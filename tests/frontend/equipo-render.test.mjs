import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createInertiaApp } from '@inertiajs/react';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

let server;
let EquipoOperativo;

before(async () => {
    server = await createServer({
        configFile: false,
        plugins: [react()],
        resolve: { alias: { '@': fileURLToPath(new URL('../../resources/js', import.meta.url)) } },
        server: { middlewareMode: true, hmr: false, watch: null },
        appType: 'custom',
    });
    EquipoOperativo = (await server.ssrLoadModule('/resources/js/Pages/EquipoOperativo.jsx')).default;
});

after(async () => { await server?.close(); });

test('operational team renders crew and staff data without a runtime error', async () => {
    const response = await createInertiaApp({
        page: {
            component: 'EquipoOperativo',
            url: '/equipo',
            version: '',
            props: {
                users: [{ id: 1, name: 'Ana Pérez', email: 'ana@example.test', is_active: true, department_id: 1 }],
                crews: [{ id: 7, name: 'Cuadrilla Norte', leader_id: 1, leader: { id: 1, name: 'Ana Pérez', is_active: true }, members: [], project_id: null, project: null }],
                projects: [],
                departments: [{ id: 1, name: 'Operaciones' }],
                auth: { user: { id: 1, name: 'Ana Pérez', email: 'ana@example.test' } },
                permissions: { dashboard: true, team: true },
            },
        },
        resolve: () => EquipoOperativo,
        setup: ({ App, props }) => createElement(App, props),
        render: renderToString,
    });

    assert.match(response.body, /Equipo operativo/);
    assert.match(response.body, /Cuadrilla Norte/);
    assert.match(response.body, /Ana Pérez/);
    assert.match(response.body, /Nueva cuadrilla/);
});
