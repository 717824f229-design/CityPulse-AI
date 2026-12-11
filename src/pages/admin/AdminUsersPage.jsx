import React, { useEffect, useState } from 'react';
import { userApi } from '../../services/userApi.js';
import { departmentApi } from '../../services/departmentApi.js';
import EmptyState from '../../components/EmptyState.jsx';
import { Users, Shield, Building2, CheckCircle2, AlertCircle } from 'lucide-react';

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Edit user modal
  const [editingUser, setEditingUser] = useState(null);
  const [role, setRole] = useState('CITIZEN');
  const [deptId, setDeptId] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    try {
      const [uRes, dRes] = await Promise.all([
        userApi.getUsers(),
        departmentApi.getDepartments()
      ]);
      setUsers(uRes || []);
      setDepartments(dRes || []);
    } catch (err) {
      console.error('Failed to load user management data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleEditClick = (u) => {
    setEditingUser(u);
    setRole(u.role);
    setDeptId(u.department_id ? String(u.department_id) : '');
    setStatus(u.account_status || 'ACTIVE');
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;

    setSaving(true);
    try {
      await userApi.updateUserRole(editingUser.id, {
        role,
        department_id: deptId ? parseInt(deptId, 10) : null,
        account_status: status
      });
      setEditingUser(null);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to update user.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
            <Users className="w-5 h-5 text-cyan-400" />
            <span>User Directory & Role Authorization</span>
          </h1>
          <p className="text-xs text-slate-400">
            Promote registered citizens to Field Officers, Department Heads, or Administrators.
          </p>
        </div>

        <div className="text-xs font-mono text-cyan-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg self-start sm:self-auto">
          {users.length} registered users
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying users from PostgreSQL...</div>
      ) : users.length === 0 ? (
        <EmptyState
          title="No users found"
          message="No users currently in database."
          icon={Users}
        />
      ) : (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] text-slate-400 uppercase bg-slate-950 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Name / Username</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-mono text-cyan-400">#{u.id}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-200">{u.full_name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">@{u.username}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300">{u.email}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                        u.role === 'ADMIN' ? 'bg-rose-950 text-rose-300 border-rose-800' :
                        u.role === 'DEPARTMENT_HEAD' ? 'bg-purple-950 text-purple-300 border-purple-800' :
                        u.role === 'OFFICER' ? 'bg-blue-950 text-blue-300 border-blue-800' :
                        'bg-cyan-950 text-cyan-300 border-cyan-800'
                      }`}>
                        {u.role === 'OFFICER' ? 'Department Worker' :
                         u.role === 'DEPARTMENT_HEAD' ? 'Department Head' :
                         u.role === 'ADMIN' ? 'Admin' : 'Citizen'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {u.department_name ? `${u.department_name} (${u.department_code})` : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        u.account_status === 'ACTIVE' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-red-950 text-red-300 border border-red-800'
                      }`}>
                        {u.account_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleEditClick(u)}
                        className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-cyan-400 rounded text-xs font-semibold"
                      >
                        Edit Role / Dept
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Role Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Shield className="w-4 h-4 text-cyan-400" />
                <span>Assign Role & Department</span>
              </h3>
              <button onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="text-xs space-y-1 p-3 bg-slate-950 rounded-xl">
              <div className="font-bold text-slate-200">{editingUser.full_name}</div>
              <div className="text-slate-400 font-mono">{editingUser.email}</div>
            </div>

            <form onSubmit={handleUpdateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Assign System Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  <option value="CITIZEN">Citizen</option>
                  <option value="OFFICER">Department Worker</option>
                  <option value="DEPARTMENT_HEAD">Department Head</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Assign Department
                </label>
                <select
                  value={deptId}
                  onChange={(e) => setDeptId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  <option value="">No Department Assigned</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.department_name} ({d.department_code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Account Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="DEACTIVATED">DEACTIVATED</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-lg shadow"
                >
                  {saving ? 'Updating...' : 'Save User Authorization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
