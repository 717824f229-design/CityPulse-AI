import React, { useEffect, useState } from 'react';
import { departmentApi } from '../../services/departmentApi.js';
import { userApi } from '../../services/userApi.js';
import EmptyState from '../../components/EmptyState.jsx';
import { Building2, Plus, Mail, Phone, MapPin, Users, UserCheck, Shield, Edit2, AlertCircle } from 'lucide-react';

export default function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingDept, setEditingDept] = useState(null);

  // Form State
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [location, setLocation] = useState('');
  const [headUserId, setHeadUserId] = useState('');
  const [deptStatus, setDeptStatus] = useState('ACTIVE');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    try {
      const [deptData, userData] = await Promise.all([
        departmentApi.getDepartments(),
        userApi.getUsers()
      ]);
      setDepartments(deptData || []);
      setUsers(userData || []);
    } catch (err) {
      console.error('Failed to load departments or users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingDept(null);
    setDeptName('');
    setDeptCode('');
    setDescription('');
    setContactEmail('');
    setContactPhone('');
    setLocation('');
    setHeadUserId('');
    setDeptStatus('ACTIVE');
    setShowModal(true);
  };

  const openEditModal = (d) => {
    setEditingDept(d);
    setDeptName(d.department_name);
    setDeptCode(d.department_code);
    setDescription(d.description || '');
    setContactEmail(d.contact_email || '');
    setContactPhone(d.contact_phone || '');
    setLocation(d.location || '');
    setHeadUserId(d.head_user_id ? String(d.head_user_id) : '');
    setDeptStatus(d.status || 'ACTIVE');
    setShowModal(true);
  };

  const handleSaveDepartment = async (e) => {
    e.preventDefault();
    if (!deptName || (!editingDept && !deptCode)) return;

    setSaving(true);
    try {
      if (editingDept) {
        await departmentApi.updateDepartment(editingDept.id, {
          department_name: deptName,
          description,
          contact_email: contactEmail,
          contact_phone: contactPhone,
          location,
          head_user_id: headUserId ? parseInt(headUserId, 10) : null,
          status: deptStatus
        });
      } else {
        await departmentApi.createDepartment({
          department_name: deptName,
          department_code: deptCode,
          description,
          contact_email: contactEmail,
          contact_phone: contactPhone,
          location,
          head_user_id: headUserId ? parseInt(headUserId, 10) : null
        });
      }
      setShowModal(false);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to save department.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-indigo-400" />
            <span>Municipal Departments</span>
          </h1>
          <p className="text-xs text-slate-400">
            Create departments, assign Department Heads, and monitor departmental workforce.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs rounded-xl shadow flex items-center gap-1.5 self-start sm:self-auto transition"
        >
          <Plus className="w-4 h-4" />
          <span>Add Department</span>
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying departments from PostgreSQL...</div>
      ) : departments.length === 0 ? (
        <EmptyState
          title="No departments found"
          message="Zero departments in database. Click 'Add Department' to create the city departments (e.g. Water, Roads, Sanitation, Electricity, Drainage)."
          icon={Building2}
          action={
            <button
              onClick={openCreateModal}
              className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs rounded-lg transition"
            >
              Add First Department
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((d) => (
            <div key={d.id} className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3.5 flex flex-col justify-between hover:border-slate-700 transition">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-indigo-400">
                    {d.department_code}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    d.status === 'ACTIVE' ? 'bg-emerald-950 text-emerald-300 border-emerald-800' : 'bg-red-950 text-red-300 border-red-800'
                  }`}>
                    {d.status}
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-100">{d.department_name}</h3>
                  <p className="text-xs text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                    {d.description || 'No description provided.'}
                  </p>
                </div>

                {/* Department Head Display */}
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800/80 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 flex items-center gap-1 font-semibold">
                      <UserCheck className="w-3.5 h-3.5 text-purple-400" />
                      <span>Department Head:</span>
                    </span>
                    <button
                      onClick={() => openEditModal(d)}
                      className="text-[11px] text-cyan-400 hover:underline"
                    >
                      {d.head_name ? 'Change' : 'Assign'}
                    </button>
                  </div>
                  {d.head_name ? (
                    <span className="font-bold text-purple-300 block">{d.head_name}</span>
                  ) : (
                    <span className="text-amber-400 text-[11px] flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      <span>No Head Assigned Yet</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1 text-xs text-slate-400 pt-1 border-t border-slate-800">
                  {d.contact_email && (
                    <div className="flex items-center gap-1.5 truncate">
                      <Mail className="w-3.5 h-3.5 text-slate-500" />
                      <span>{d.contact_email}</span>
                    </div>
                  )}
                  {d.location && (
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      <span>{d.location}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                <div className="text-[11px] text-slate-400 font-mono space-x-2">
                  <span><strong className="text-slate-200">{d.officer_count || 0}</strong> Workers</span>
                  <span>•</span>
                  <span><strong className="text-cyan-400">{d.active_incidents || 0}</strong> Active</span>
                </div>

                <button
                  onClick={() => openEditModal(d)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-xs font-semibold flex items-center gap-1 transition"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Edit</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Department Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-cyan-400" />
                <span>{editingDept ? `Edit ${editingDept.department_name}` : 'Create City Department'}</span>
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveDepartment} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Department Name *
                </label>
                <input
                  type="text"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="e.g. Water Supply Department"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              {!editingDept && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Department Code *
                  </label>
                  <input
                    type="text"
                    value={deptCode}
                    onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
                    placeholder="e.g. WATER, ROADS, TRAFFIC, SANITATION, ELECTRICITY, DRAINAGE"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
                    required
                  />
                </div>
              )}

              {/* Assign Department Head Dropdown */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Assign Department Head
                </label>
                <select
                  value={headUserId}
                  onChange={(e) => setHeadUserId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  <option value="">-- No Department Head Assigned --</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} (@{u.username}) {u.role === 'DEPARTMENT_HEAD' ? '• (Current Head)' : ''}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  The selected user will be granted the Department Head role and will receive notifications of incoming complaints.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Responsibilities and civic scope..."
                  rows={2}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="dept@city.gov"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Contact Phone</label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+91 80 2222 3333"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Office Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. City Corporation Complex, 3rd Floor"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {editingDept && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Status</label>
                  <select
                    value={deptStatus}
                    onChange={(e) => setDeptStatus(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg text-xs hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-lg shadow transition"
                >
                  {saving ? 'Saving...' : editingDept ? 'Save Changes' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
