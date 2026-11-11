export function projectMembers(crews) {
    const unique = new Map();
    crews.forEach((crew) => (crew.members || []).forEach((member) => {
        if (member.is_active !== false && member.is_active !== 0) unique.set(member.id, member);
    }));
    return Array.from(unique.values()).sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export function ownReports(reports, userId) {
    if (userId == null) return [];
    return reports.filter((report) => Number(report.reporter_id) === Number(userId));
}

export function whatsAppReportUrl(projectCode, reportId, pdfUrl) {
    const message = `Reporte diario #${reportId} · ${projectCode}\nVer PDF: ${pdfUrl}`;
    return `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
}

export function reportSummary({ activities, description, members, startTime, endTime, overtime, externalSupport, projectStatus, days, technicians }) {
    return [
        activities.join(', '),
        description.trim() && `Descripción de actividades:\n${description.trim()}`,
        members.length > 0 && `Integrantes: ${members.map((member) => `${member.name} (ID: ${member.id})`).join(', ')}`,
        `Horario: ${startTime} a ${endTime}`,
        `Horas extra: ${overtime ? 'Sí' : 'No'}`,
        `Apoyo técnico externo: ${externalSupport ? 'Sí' : 'No'}`,
        projectStatus && `Estado del proyecto reportado: ${projectStatus}`,
        days !== '' && `Días estimados para terminar: ${days}`,
        technicians !== '' && `Técnicos estimados para terminar: ${technicians}`,
    ].filter(Boolean).join('\n\n');
}
