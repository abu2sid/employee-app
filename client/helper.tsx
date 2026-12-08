export type Employee ={
    id:number;
    managerId: number | null;
}

export function getEligibleManagers(
    employees: Employee[],
    editingId?: number,
): Employee[] {
    if(editingId === undefined) return employees;

    const excluded = new Set<number>([editingId]);
    let changed=true;

    while(changed){
        changed=false;
        for(const employee of employees){
            if(employee.managerId !== null && excluded.has(employee.managerId) && !excluded.has(employee.id)){
                excluded.add(employee.id);
                changed = true;
            }
        }
    }
    return employees.filter((employee) => !excluded.has(employee.id));
}
