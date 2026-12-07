import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createInertiaApp } from '@inertiajs/react';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

let server;
let KanbanBoard;
let previousRoute;

before(async () => {
    previousRoute = globalThis.route;
    globalThis.route = (name) => `/${name}`;
    server = await createServer({
        configFile: false,
        plugins: [react()],
        resolve: { alias: { '@': fileURLToPath(new URL('../../resources/js', import.meta.url)) } },
        server: { middlewareMode: true, hmr: false, watch: null },
        appType: 'custom',
    });
    KanbanBoard = (await server.ssrLoadModule('/resources/js/Pages/KanbanBoard.jsx')).default;
});

after(async () => {
    await server?.close();
    globalThis.route = previousRoute;
});

async function renderBoard(tasks, auth = { user: { id: 1, name: 'Ana Pérez' } }) {
    const response = await createInertiaApp({
        page: {
            component: 'KanbanBoard',
            url: '/proyectos/42/kanban',
            version: '',
            props: {
                project: { id: 42, name: 'Proyecto de prueba' },
                tasks,
                assignees: [{ id: 1, name: 'Ana Pérez' }],
                auth,
            },
        },
        resolve: () => KanbanBoard,
        setup: ({ App, props }) => createElement(App, props),
        render: renderToString,
    });
    return response.body.slice(response.body.indexOf('>') + 1);
}

test('empty projects show three empty columns without fabricated tasks', async () => {
    const html = await renderBoard([]);
    assert.equal((html.match(/Sin tareas en esta etapa/g) || []).length, 4);
    for (const heading of ['Por hacer', 'En progreso', 'Terminado']) {
        assert.match(html, new RegExp(`aria-label="Columna ${heading}"`));
    }
    assert.doesNotMatch(html, /Tendido de canalización|Darwin Bernal|Conectorización/);
});

test('tasks appear in their own columns with real assignees and escaped descriptions', async () => {
    const html = await renderBoard([
        { id: 91, title: 'Preparar material', description: '<script>unsafe</script>', status: 'por_hacer', assignee: { name: 'Rosa García' } },
        { id: 92, title: 'Instalar cable', status: 'en_progreso', assigned_to: 1 },
        { id: 93, title: 'Revisar entrega', status: 'terminado' },
    ]);
    const pending = html.indexOf('aria-label="Columna Por hacer"');
    const progress = html.indexOf('aria-label="Columna En progreso"');
    const done = html.indexOf('aria-label="Columna Terminado"');
    assert.ok(pending > 0 && progress > pending && done > progress);
    assert.ok(html.indexOf('Preparar material', pending) > pending && html.indexOf('Preparar material', pending) < progress);
    assert.ok(html.indexOf('Instalar cable', progress) > progress && html.indexOf('Instalar cable', progress) < done);
    assert.ok(html.indexOf('Revisar entrega', done) > done);
    assert.match(html, /Rosa García/);
    assert.match(html, /Sin asignar/);
    assert.match(html, /&lt;script&gt;unsafe&lt;\/script&gt;/);
    assert.doesNotMatch(html, /<script>unsafe/);
});

test('guests see a sign-in prompt and no task status action', async () => {
    const html = await renderBoard([{ id: 1, title: 'Preparar', status: 'por_hacer' }], { user: null });
    assert.match(html, /Iniciar sesión/);
    const statusButtons = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)]
        .map(([button]) => button)
        .filter((button) => button.includes('>Iniciar<'));
    assert.equal(statusButtons.length, 0);
});
