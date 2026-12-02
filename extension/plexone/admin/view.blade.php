<form action="" method="POST">
  {{ csrf_field() }}
  {{ method_field('PATCH') }}

  <div class="row">
    <div class="col-xs-12 col-md-6">
      <div class="box box-primary">
        <div class="box-header with-border"><h3 class="box-title">General</h3></div>
        <div class="box-body">
          <div class="form-group">
            <label class="control-label">PlexOne</label>
            <select name="enabled" class="form-control">
              <option value="1" @if($blueprint->dbGet('{identifier}', 'enabled') !== '0') selected @endif>Enabled</option>
              <option value="0" @if($blueprint->dbGet('{identifier}', 'enabled') === '0') selected @endif>Disabled</option>
            </select>
          </div>
          <div class="form-group">
            <label class="control-label">Status</label>
            @php($status = $blueprint->dbGet('{identifier}', 'status') ?: 'live')
            <select name="status" class="form-control">
              <option value="live" @if($status === 'live') selected @endif>Live</option>
              <option value="coming_soon" @if($status === 'coming_soon') selected @endif>Coming Soon</option>
              <option value="maintenance" @if($status === 'maintenance') selected @endif>Maintenance</option>
            </select>
            <p class="text-muted small">Coming Soon and Maintenance change the home button and block chat.</p>
          </div>
          <div class="form-group">
            <label class="control-label">Backend URL</label>
            <input type="url" name="backend_url" class="form-control" required value="{{ $blueprint->dbGet('{identifier}', 'backend_url') }}" placeholder="https://your-plexone-app.zite.so">
          </div>
          <div class="form-group">
            <label class="control-label">Panel secret</label>
            <input type="password" name="panel_secret" class="form-control" autocomplete="new-password" placeholder="{{ $blueprint->dbGet('{identifier}', 'panel_secret') ? 'Saved. Leave blank to keep it.' : 'Paste the shared secret' }}">
          </div>
        </div>
      </div>
    </div>

    <div class="col-xs-12 col-md-6">
      <div class="box box-primary">
        <div class="box-header with-border"><h3 class="box-title">Credits</h3></div>
        <div class="box-body">
          <div class="form-group">
            <label class="control-label">Base free credits per server (every 24 hours)</label>
            <input type="number" step="0.01" min="0" name="daily_credits" class="form-control" value="{{ $blueprint->dbGet('{identifier}', 'daily_credits') ?: 10 }}">
          </div>
          <div class="row">
            <div class="col-xs-4"><label class="control-label">Low</label><input type="number" step="0.01" min="0" name="cost_low" class="form-control" value="{{ $blueprint->dbGet('{identifier}', 'cost_low') ?: 0.5 }}"></div>
            <div class="col-xs-4"><label class="control-label">Standard</label><input type="number" step="0.01" min="0" name="cost_standard" class="form-control" value="{{ $blueprint->dbGet('{identifier}', 'cost_standard') ?: 1 }}"></div>
            <div class="col-xs-4"><label class="control-label">High</label><input type="number" step="0.01" min="0" name="cost_high" class="form-control" value="{{ $blueprint->dbGet('{identifier}', 'cost_high') ?: 2.5 }}"></div>
          </div>
          <p class="text-muted small" style="margin-top:8px">Credits per reply by effort level.</p>
        </div>
      </div>
    </div>
  </div>

  <div class="box box-primary">
    <div class="box-header with-border"><h3 class="box-title">Servers</h3></div>
    <div class="box-body table-responsive no-padding">
      <table class="table table-hover">
        <thead><tr><th>Server</th><th>Daily limit (blank = base)</th><th>Extra credits</th><th>Add or remove</th></tr></thead>
        <tbody>
          @foreach($servers as $server)
            <tr>
              <td>{{ $server->name }} <code>{{ $server->uuidShort }}</code></td>
              <td><input type="number" step="0.01" min="0" class="form-control input-sm" name="servers[{{ $server->id }}][daily_limit]" value="{{ $server->daily_limit !== null ? (float) $server->daily_limit : '' }}"></td>
              <td>{{ (float) ($server->extra_credits ?? 0) }}</td>
              <td><input type="number" step="0.01" class="form-control input-sm" name="servers[{{ $server->id }}][add_credits]" placeholder="0"></td>
            </tr>
          @endforeach
        </tbody>
      </table>
    </div>
    <div class="box-footer"><button type="submit" class="btn btn-primary pull-right">Save</button></div>
  </div>
</form>
