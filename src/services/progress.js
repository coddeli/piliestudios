export function calculateProgress(units, completedSections) {
  const sectionCount = units.reduce((total, unit) => total + unit.sections.length, 0);
  const completed = units.reduce(
    (total, unit) => total + unit.sections.filter((section) => completedSections.includes(section.id)).length,
    0,
  );
  return {
    completed,
    total: sectionCount,
    percentage: sectionCount ? Math.round((completed / sectionCount) * 100) : 0,
    units: units.map((unit) => {
      const done = unit.sections.filter((section) => completedSections.includes(section.id)).length;
      return { id: unit.id, completed: done, total: unit.sections.length, status: done === 0 ? "Pendiente" : done === unit.sections.length ? "Estudiada" : "En progreso" };
    }),
  };
}
