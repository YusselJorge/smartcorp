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

before(async () => {
    server = await createServer({
        configFile: false,
        plugins: [react()],
        resolve: { alias: { '@': fileURLToPath(new URL('../../resources/js', import.meta.url)) } },
        server: { middlewareMode: true, hmr: false, watch: null },
        appType: 'custom',
    });
    KanbanBoard = (await server.ssrLoadModule('/resources/js/Pages/KanbanBoard.jsx')).default;
});

after(async () => { await server?.close(); });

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
    assert.equal((html.match(/Sin tareas en esta etapa/g) || []).length, 3);
    for (const heading of ['Por Hacer', 'En Progreso', 'Terminado']) {
        assert.match(html, new RegExp(`<h2[^>]*>${heading}</h2>`));
    }
    assert.doesNotMatch(html, /Tendido de canalización|Darwin Bernal|Conectorización/);
    assert.match(html, /\+ Nueva Tarea/);
});

test('tasks appear in their own columns with real assignees and escaped descriptions', async () => {
    const html = await renderBoard([
        { id: 91, title: 'Preparar material', description: '<script>unsafe</script>', status: 'por_hacer', assignee: { name: 'Rosa García' } },
        { id: 92, title: 'Instalar cable', status: 'en_progreso', assigned_to: 1 },
        { id: 93, title: 'Revisar entrega', status: 'terminado' },
    ]);
    const pending = html.indexOf('>Por Hacer</h2>');
    const progress = html.indexOf('>En Progreso</h2>');
    const done = html.indexOf('>Terminado</h2>');
    assert.ok(html.indexOf('Preparar material') > pending && html.indexOf('Preparar material') < progress);
    assert.ok(html.indexOf('Instalar cable') > progress && html.indexOf('Instalar cable') < done);
    assert.ok(html.indexOf('Revisar entrega') > done);
    assert.match(html, /Rosa García/);
    assert.match(html, /Sin asignar/);
    assert.match(html, /&lt;script&gt;unsafe&lt;\/script&gt;/);
    assert.doesNotMatch(html, /<script>unsafe/);
});

test('guests see a sign-in prompt and cannot submit status changes', async () => {
    const html = await renderBoard([{ id: 1, title: 'Preparar', status: 'por_hacer' }], { user: null });
    assert.match(html, /Inicia sesión/);
    const statusButton = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)]
        .map(([button]) => button)
        .find((button) => button.includes('Iniciar → En Progreso'));
    assert.ok(statusButton);
    assert.match(statusButton, /disabled=""/);
});
