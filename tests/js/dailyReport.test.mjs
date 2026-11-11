import test from 'node:test';
import assert from 'node:assert/strict';
import { ownReports, projectMembers, reportSummary, whatsAppReportUrl } from '../../resources/js/Support/dailyReport.js';

test('lista integrantes activos de las cuadrillas sin duplicados', () => {
    const ana = { id: 1, name: 'Ana', is_active: true };
    const zoe = { id: 2, name: 'Zoe', is_active: 1 };
    const inactive = { id: 3, name: 'Inactivo', is_active: false };
    assert.deepEqual(projectMembers([{ members: [zoe, ana, inactive] }, { members: [ana] }]), [ana, zoe]);
});

test('muestra únicamente reportes del usuario identificado', () => {
    const reports = [{ id: 1, reporter_id: 5 }, { id: 2, reporter_id: 6 }, { id: 3, reporter_id: '5' }];
    assert.deepEqual(ownReports(reports, 5).map((report) => report.id), [1, 3]);
    assert.deepEqual(ownReports(reports, null), []);
});

test('conserva integrantes, horas extra, estado y estimaciones en el resumen', () => {
    const summary = reportSummary({
        activities: ['Configuración', 'Pruebas generales'], description: 'Trabajo en sitio.',
        members: [{ id: 7, name: 'Ana' }], startTime: '08:00', endTime: '18:30',
        overtime: true, externalSupport: false, projectStatus: 'Pausado', days: '0', technicians: '2',
    });
    for (const value of ['Configuración, Pruebas generales', 'Trabajo en sitio.', 'Ana (ID: 7)', '08:00 a 18:30', 'Horas extra: Sí', 'Estado del proyecto reportado: Pausado', 'Días estimados para terminar: 0', 'Técnicos estimados para terminar: 2']) {
        assert.ok(summary.includes(value), value);
    }
});

test('distingue horas extra negativas y omite estimaciones vacías', () => {
    const summary = reportSummary({ activities: ['Cableado'], description: '', members: [], startTime: '08:00', endTime: '17:00', overtime: false, externalSupport: false, projectStatus: '', days: '', technicians: '' });
    assert.ok(summary.includes('Horas extra: No'));
    assert.ok(!summary.includes('Días estimados'));
    assert.ok(!summary.includes('Integrantes:'));
});

test('prepara un mensaje de WhatsApp con el folio y el enlace firmado intacto', () => {
    const pdfUrl = 'https://smartcorp.test/shared/pdf/42?expires=123&signature=abc%2Bdef';
    const url = new URL(whatsAppReportUrl('SC-01 & Norte', 42, pdfUrl));
    assert.equal(url.origin, 'https://api.whatsapp.com');
    assert.equal(url.pathname, '/send');
    assert.equal(url.searchParams.get('text'), `Reporte diario #42 · SC-01 & Norte\nVer PDF: ${pdfUrl}`);
});
