import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchChangeRequests } from '../services/api';

// Uma proposta não é um registro efetivo: só o autor a vê no módulo.
export function useModuleChanges(module) {
  const { user } = useAuth();
  const userId = user?.id;
  const role = user?.role;
  const [changes, setChanges] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId || role === 'admin') return undefined;
    let active = true;
    const load = () => fetchChangeRequests()
      .then((items) => {
        if (active) {
          setChanges(items.filter((item) =>
            (!module || item.operation.split(' ')[1]?.startsWith(`/${module}/`)) &&
            item.requested_by === userId && ['pending', 'rejected'].includes(item.status)
          ));
          setError('');
        }
      })
      .catch((err) => { if (active) setError(err.message); });
    load();
    window.addEventListener('inv:change-pending', load);
    return () => { active = false; window.removeEventListener('inv:change-pending', load); };
  }, [module, userId, role]);

  return { changes, error };
}

export function pendingFor(changes, id, parameter = 'id') {
  return changes.filter((change) => Number(change.params?.[parameter]) === Number(id));
}

export function pendingCreates(changes, module) {
  return changes.filter((change) => change.operation === `POST /${module}/`);
}
