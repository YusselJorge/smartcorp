import OperationalLayout from '@/Layouts/OperationalLayout';
import ProjectSelector from '@/Components/ProjectSelector';
import NodeVerification from './NodeVerification';
import ReporteDiario from './ReporteDiario';
export default function FieldWorkspace({
    mode,
    projects,
    project,
    nodes = [],
}) {
    const isNodes = mode === 'nodes';
    return (
        <OperationalLayout
            title={
                isNodes
                    ? 'Nodos · Instaladores'
                    : 'Reporte diario · Instaladores'
            }
        >
            <ProjectSelector
                projects={projects}
                project={project}
                path={isNodes ? '/verificacion-nodos' : '/reporte-diario'}
            />
            {project ? (
                isNodes ? (
                    <NodeVerification
                        key={project.id}
                        project={project}
                        initialNodes={nodes}
                    />
                ) : (
                    <ReporteDiario key={project.id} project={project} />
                )
            ) : (
                <p>Selecciona un proyecto cuando esté disponible.</p>
            )}
        </OperationalLayout>
    );
}
