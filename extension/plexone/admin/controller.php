<?php

namespace Pterodactyl\Http\Controllers\Admin\Extensions\{identifier};

use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\View\Factory as ViewFactory;
use Illuminate\View\View;
use Pterodactyl\BlueprintFramework\Libraries\ExtensionLibrary\Admin\BlueprintAdminLibrary as BlueprintExtensionLibrary;
use Pterodactyl\Http\Controllers\Controller;
use Pterodactyl\Http\Requests\Admin\AdminFormRequest;
use Pterodactyl\Models\Server;

class {identifier}ExtensionController extends Controller
{
    public function __construct(private ViewFactory $view, private BlueprintExtensionLibrary $blueprint) {}

    public function index(): View
    {
        $servers = Server::query()
            ->leftJoin('plexone_server_credits as c', 'c.server_id', '=', 'servers.id')
            ->orderBy('servers.name')
            ->limit(1000)
            ->get(['servers.id', 'servers.name', 'servers.uuidShort', 'c.daily_limit', 'c.extra_credits']);

        return $this->view->make('admin.extensions.{identifier}.index', [
            'root' => '/admin/extensions/{identifier}',
            'blueprint' => $this->blueprint,
            'servers' => $servers,
        ]);
    }

    public function update({identifier}SettingsFormRequest $request): RedirectResponse
    {
        $data = $request->validated();
        foreach (['enabled', 'status', 'backend_url', 'daily_credits', 'cost_low', 'cost_standard', 'cost_high'] as $key) {
            $this->blueprint->dbSet('{identifier}', $key, (string) $data[$key]);
        }
        if (!empty($data['panel_secret'])) {
            $this->blueprint->dbSet('{identifier}', 'panel_secret', $data['panel_secret']); // Blank keeps the current secret.
        }

        foreach ($data['servers'] ?? [] as $serverId => $values) {
            if (!Server::query()->whereKey($serverId)->exists()) continue;
            DB::table('plexone_server_credits')->insertOrIgnore(['server_id' => $serverId, 'created_at' => now(), 'updated_at' => now()]);
            $add = (float) ($values['add_credits'] ?? 0);
            DB::table('plexone_server_credits')->where('server_id', $serverId)->update([
                'daily_limit' => ($values['daily_limit'] ?? '') === '' ? null : (float) $values['daily_limit'],
                'extra_credits' => DB::raw('GREATEST(0, extra_credits + ' . round($add, 2) . ')'),
                'updated_at' => now(),
            ]);
        }

        return redirect()->route('admin.extensions.{identifier}.index');
    }
}

class {identifier}SettingsFormRequest extends AdminFormRequest
{
    public function rules(): array
    {
        return [
            'enabled' => 'required|in:0,1',
            'status' => 'required|in:live,coming_soon,maintenance',
            'backend_url' => 'required|url|starts_with:https://|max:255',
            'panel_secret' => 'nullable|string|min:24|max:255',
            'daily_credits' => 'required|numeric|min:0|max:100000',
            'cost_low' => 'required|numeric|min:0|max:1000',
            'cost_standard' => 'required|numeric|min:0|max:1000',
            'cost_high' => 'required|numeric|min:0|max:1000',
            'servers' => 'nullable|array',
            'servers.*.daily_limit' => 'nullable|numeric|min:0|max:100000',
            'servers.*.add_credits' => 'nullable|numeric|min:-100000|max:100000',
        ];
    }
}
