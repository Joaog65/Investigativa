import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  fetchChangeRequest, fetchChangeRequests, reviewChangeRequest,
  fetchFamilies, fetchMembers, fetchRoles, fetchProductCategories,
} from '../services/api';

export function useChangeRequests() {
  const { id } = useParams();
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [lookups, setLookups] = useState({ families: [], members: [], roles: [], categories: [] });

  useEffect(() => {
    if (user?.role !== 'admin') return;
    let active = true;
    Promise.allSettled([
      fetchFamilies({ status: 'all' }), fetchMembers({}), fetchRoles(), fetchProductCategories(),
    ]).then(([families, members, roles, categories]) => {
      if (active) setLookups({
        families: families.status === 'fulfilled' ? families.value : [],
        members: members.status === 'fulfilled' ? members.value : [],
        roles: roles.status === 'fulfilled' ? [...roles.value.active, ...roles.value.archived] : [],
        categories: categories.status === 'fulfilled' ? categories.value : [],
      });
    });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([fetchChangeRequests(), id ? fetchChangeRequest(id) : Promise.resolve(null)])
      .then(([items, request]) => {
        if (active) { setRequests(items); setSelected(request); }
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const review = async (action) => {
    if (!selected || saving) return;
    setSaving(true);
    setError('');
    try {
      await reviewChangeRequest(selected.id, action, reason);
      const [items, current] = await Promise.all([fetchChangeRequests(), fetchChangeRequest(selected.id)]);
      setRequests(items);
      setSelected(current);
      setReason('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return { user, requests, selected, loading, saving, error, reason, setReason, review, lookups };
}
