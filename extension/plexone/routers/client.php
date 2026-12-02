<?php

use Illuminate\Support\Facades\Route;
use Pterodactyl\BlueprintFramework\Extensions\plexone\PlexOneController;

// Mounted by Blueprint under /api/client/extensions/plexone, behind the panel's normal client auth (session + CSRF).
Route::get('/servers/{server}/status', [PlexOneController::class, 'status']);
Route::post('/servers/{server}/chat', [PlexOneController::class, 'chat'])->middleware('throttle:20,1');
