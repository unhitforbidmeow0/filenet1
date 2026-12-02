<?php

namespace Pterodactyl\BlueprintFramework\Extensions\plexone;

use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Pterodactyl\BlueprintFramework\Libraries\ExtensionLibrary\Client\BlueprintClientLibrary as BlueprintExtensionLibrary;
use Pterodactyl\Http\Controllers\Controller;
use Pterodactyl\Models\Server;

/**
 * Panel side of PlexOne. Everything that matters is enforced here, never in the browser:
 * server access, global on/off and status, credits, and which actions a mode may offer.
 * File and console actions themselves run through the panel's own client API with the
 * user's permissions, so PlexOne can never do more than the user could do by hand.
 */
class PlexOneController extends Controller
{
    private const UNREACHABLE = 'The PlexOne backend is unreachable, contact PlexScale support.';
    private const MAX_STEPS = 8;

    public function __construct(private BlueprintExtensionLibrary $blueprint) {}

    private function setting(string $key, $default)
    {
        $v = $this->blueprint->dbGet('plexone', $key);
        return ($v === null || $v === '') ? $default : $v;
    }

    private function config(): array
    {
        return [
            'enabled' => (string) $this->setting('enabled', '1') === '1',
            'status' => in_array($s = (string) $this->setting('status', 'live'), ['live', 'coming_soon', 'maintenance'], true) ? $s : 'live',
            'base' => max(0, (float) $this->setting('daily_credits', 10)),
            'cost' => [
                'low' => max(0, (float) $this->setting('cost_low', 0.5)),
                'standard' => max(0, (float) $this->setting('cost_standard', 1)),
                'high' => max(0, (float) $this->setting('cost_high', 2.5)),
            ],
        ];
    }

    /** Resolves the server and confirms the signed-in user owns it, is a subuser, or is a root admin. */
    private function server(Request $request, string $id): Server
    {
        $user = $request->user();
        abort_unless($user, 401);
        $server = Server::query()->where('uuidShort', $id)->orWhere('uuid', $id)->first();
        abort_unless($server, 404);
        $allowed = $user->root_admin || $server->owner_id === $user->id
            || $server->subusers()->where('user_id', $user->id)->exists();
        abort_unless($allowed, 404);
        return $server;
    }

    private function row(Server $server, bool $lock = false)
    {
        DB::table('plexone_server_credits')->insertOrIgnore(['server_id' => $server->id, 'created_at' => now(), 'updated_at' => now()]);
        $q = DB::table('plexone_server_credits')->where('server_id', $server->id);
        return $lock ? $q->lockForUpdate()->first() : $q->first();
    }

    private function balance($row, float $base): array
    {
        $start = $row->window_start ? Carbon::parse($row->window_start) : null;
        $active = $start && now()->lt($start->copy()->addDay());
        $used = $active ? (float) $row->used_in_window : 0.0;
        $limit = $row->daily_limit !== null ? (float) $row->daily_limit : $base;
        $daily = max(0, round($limit - $used, 2));
        $extra = (float) $row->extra_credits;
        return ['daily' => $daily, 'extra' => $extra, 'used' => $used, 'active' => $active, 'remaining' => round($daily + $extra, 2), 'start' => $row->window_start];
    }

    public function status(Request $request, string $server): JsonResponse
    {
        $s = $this->server($request, $server);
        $cfg = $this->config();
        $b = $this->balance($this->row($s), $cfg['base']);
        return response()->json(['enabled' => $cfg['enabled'], 'status' => $cfg['status'], 'credits' => $b['remaining'], 'cost' => $cfg['cost']]);
    }

    private function charge(Server $server, float $cost, float $base): ?array
    {
        return DB::transaction(function () use ($server, $cost, $base) {
            $row = $this->row($server, true);
            $b = $this->balance($row, $base);
            if ($b['remaining'] < $cost) return null;
            $fromDaily = min($b['daily'], $cost);
            $fromExtra = round($cost - $fromDaily, 2);
            $start = $b['active'] ? $row->window_start : now();
            DB::table('plexone_server_credits')->where('id', $row->id)->update([
                'used_in_window' => round($b['used'] + $fromDaily, 2),
                'extra_credits' => round($b['extra'] - $fromExtra, 2),
                'window_start' => $start,
                'updated_at' => now(),
            ]);
            return ['daily' => $fromDaily, 'extra' => $fromExtra, 'start' => (string) $start];
        });
    }

    private function refund(Server $server, array $c): void
    {
        DB::transaction(function () use ($server, $c) {
            $row = $this->row($server, true);
            $same = (string) $row->window_start === $c['start'];
            DB::table('plexone_server_credits')->where('id', $row->id)->update([
                'used_in_window' => $same ? max(0, round((float) $row->used_in_window - $c['daily'], 2)) : $row->used_in_window,
                'extra_credits' => round((float) $row->extra_credits + $c['extra'], 2),
                'updated_at' => now(),
            ]);
        });
    }

    public function chat(Request $request, string $server): JsonResponse
    {
        $s = $this->server($request, $server);
        $cfg = $this->config();
        if (!$cfg['enabled']) return response()->json(['error' => 'PlexOne is currently disabled.'], 403);
        if ($cfg['status'] === 'coming_soon') return response()->json(['error' => 'PlexOne is coming soon.'], 403);
        if ($cfg['status'] === 'maintenance') return response()->json(['error' => 'PlexOne is under maintenance.'], 403);

        $data = $request->validate([
            'effort' => 'required|in:low,standard,high',
            'mode' => 'required|in:ask,full,chat',
            'turn' => 'nullable|string|size:40',
            'messages' => 'required|array|min:1|max:120',
            'messages.*.role' => 'required|in:user,assistant,tool',
        ]);
        if (strlen(json_encode($data['messages'] = $request->input('messages'))) > 600000) {
            return response()->json(['error' => 'This chat is too long. Start a new chat.'], 422);
        }

        $userId = $request->user()->id;
        $charged = null;
        $continuation = false;
        $mode = $data['mode'];
        $effort = $data['effort'];
        $cost = $cfg['cost'][$effort];

        if (!empty($data['turn'])) {
            // A follow-up step after tool results. Only valid for the same user and server, and only a few times per paid message.
            $key = 'plexone:turn:' . $data['turn'];
            $turn = Cache::get($key);
            if (!$turn || $turn['server'] !== $s->id || $turn['user'] !== $userId || $turn['steps'] <= 0) {
                return response()->json(['error' => 'This reply has expired. Send your message again.'], 409);
            }
            $turn['steps']--;
            Cache::put($key, $turn, now()->addMinutes(15));
            $continuation = true;
            $mode = $turn['mode'] === 'chat' ? 'chat' : $mode;
            $effort = $turn['effort'];
            $token = $data['turn'];
        } else {
            if (end($data['messages'])['role'] !== 'user') return response()->json(['error' => 'Invalid request.'], 422);
            $charged = $this->charge($s, $cost, $cfg['base']);
            if (!$charged) {
                $b = $this->balance($this->row($s), $cfg['base']);
                return response()->json(['error' => 'out_of_credits', 'credits' => $b['remaining']], 402);
            }
            $token = Str::random(40);
            Cache::put('plexone:turn:' . $token, ['server' => $s->id, 'user' => $userId, 'steps' => self::MAX_STEPS, 'mode' => $mode, 'effort' => $effort], now()->addMinutes(15));
        }

        $url = rtrim((string) $this->setting('backend_url', ''), '/');
        $secret = (string) $this->setting('panel_secret', '');
        try {
            $res = Http::withToken($secret)->acceptJson()->timeout(150)->post($url . '/api/panel/chat', [
                'serverId' => $s->uuidShort,
                'effort' => $effort,
                'mode' => $mode,
                'credits' => $continuation ? 0 : $cost,
                'continuation' => $continuation,
                'messages' => $data['messages'],
            ]);
            if (!$res->successful() || !in_array($res->json('type'), ['message', 'tool_calls'], true)) {
                throw new \RuntimeException('backend status ' . $res->status());
            }
        } catch (\Throwable $e) {
            Log::warning('PlexOne backend error: ' . $e->getMessage());
            if ($charged) $this->refund($s, $charged);
            return response()->json(['error' => self::UNREACHABLE], 502);
        }

        if ($charged && $res->json('kb')) $this->refund($s, $charged); // Knowledge base answers are free.

        $b = $this->balance($this->row($s), $cfg['base']);
        return response()->json([
            'type' => $res->json('type'),
            'content' => (string) $res->json('content', ''),
            'calls' => $res->json('type') === 'tool_calls' ? array_slice((array) $res->json('calls', []), 0, 6) : [],
            'turn' => $token,
            'credits' => $b['remaining'],
        ]);
    }
}
