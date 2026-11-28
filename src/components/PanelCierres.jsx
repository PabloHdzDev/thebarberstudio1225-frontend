import { useEffect, useState } from 'react';
import { FaPlus, FaTrash, FaUmbrellaBeach, FaTriangleExclamation } from 'react-icons/fa6';
import api from '../api';
import { hoyEnGuadalajara, rangoLegible, diasQueDura } from '../utils/cierres';

const FORMULARIO_VACIO = { desde: '', hasta: '', motivo: '' };

// Vacaciones y cierres: franjas de días en las que la página no deja agendar.
// "onCambio" avisa al panel para que el calendario de la agenda se repinte.
function PanelCierres({ onAviso, onCambio }) {
  const [cierres, setCierres] = useState(null);
  const [form, setForm] = useState(FORMULARIO_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    api.get('/cierres')
      .then((res) => { if (vigente) setCierres(res.data); })
      .catch(() => { if (vigente) setCierres([]); });
    return () => { vigente = false; };
  }, []);

  const agregar = async (e) => {
    e.preventDefault();
    setError('');
    setGuardando(true);
    try {
      // Sin fecha final, se cierra un solo día
      const res = await api.post('/cierres', { ...form, hasta: form.hasta || form.desde });
      setCierres((previos) => [...previos, res.data.cierre].sort((a, b) => a.desde.localeCompare(b.desde)));
      setForm(FORMULARIO_VACIO);
      onCambio?.();

      const { citasAfectadas } = res.data;
      onAviso(citasAfectadas
        ? `Cierre guardado. Ojo: ya hay ${citasAfectadas} ${citasAfectadas === 1 ? 'cita agendada' : 'citas agendadas'} en esos días.`
        : 'Cierre guardado. Esos días ya no se pueden agendar.');
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudo guardar el cierre.');
    } finally {
      setGuardando(false);
    }
  };

  const quitar = async (cierre) => {
    if (!window.confirm(`¿Quitar el cierre ${rangoLegible(cierre)}? Se podrá volver a agendar esos días.`)) return;
    try {
      await api.delete(`/cierres/${cierre._id}`);
      setCierres((previos) => previos.filter((c) => c._id !== cierre._id));
      onCambio?.();
      onAviso('Cierre eliminado');
    } catch (err) {
      onAviso(err.response?.data?.mensaje || 'No se pudo eliminar', 'error');
    }
  };

  const hoy = hoyEnGuadalajara();

  return (
    <div className="bg-white rounded-2xl shadow-sm p-6 md:p-8 mt-6">
      <div className="mb-6">
        <h3 className="font-black text-negro-barber uppercase tracking-tight text-lg flex items-center gap-2">
          <FaUmbrellaBeach className="text-dorado" /> Vacaciones y cierres
        </h3>
        <p className="text-sm text-gray-400 mt-1">
          Días seguidos en los que no tomas citas. La página deja de ofrecerlos
          y tus clientes ven el aviso al elegir la fecha.
        </p>
      </div>

      {cierres === null ? (
        <div className="flex justify-center py-8">
          <div className="w-8 h-8 border-4 border-gray-200 border-t-dorado rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {cierres.length === 0 ? (
            <p className="text-sm text-gray-400 bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl p-5 text-center">
              No tienes cierres programados.
            </p>
          ) : (
            <ul className="space-y-2">
              {cierres.map((cierre) => {
                const enCurso = cierre.desde <= hoy && hoy <= cierre.hasta;
                const dias = diasQueDura(cierre);
                return (
                  <li
                    key={cierre._id}
                    className={`flex flex-wrap items-center gap-3 p-4 rounded-xl border ${
                      enCurso ? 'bg-dorado/10 border-dorado/40' : 'bg-white border-gray-100'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-black text-sm text-negro-barber">
                        {rangoLegible(cierre).replace(/^./, (c) => c.toUpperCase())}
                        {enCurso && (
                          <span className="ml-2 text-[9px] font-black uppercase tracking-widest text-dorado-hover bg-dorado/20 px-2 py-0.5 rounded-full">
                            En curso
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {dias === 1 ? '1 día' : `${dias} días`}
                        {cierre.motivo && ` · ${cierre.motivo}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => quitar(cierre)}
                      aria-label={`Quitar cierre ${rangoLegible(cierre)}`}
                      className="bg-gray-100 text-red-500 p-3 rounded-xl hover:bg-red-500 hover:text-white transition-colors"
                    >
                      <FaTrash />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <form onSubmit={agregar} className="mt-6 pt-6 border-t border-gray-100 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cierre-desde" className="text-[10px] font-black uppercase text-gray-400 tracking-widest">
                  Desde
                </label>
                <input
                  id="cierre-desde"
                  type="date"
                  required
                  min={hoy}
                  value={form.desde}
                  onChange={(e) => setForm({ ...form, desde: e.target.value })}
                  className="w-full mt-1 p-3 bg-gray-50 border-2 border-gray-100 rounded-xl focus:border-dorado focus:outline-none font-bold text-sm"
                />
              </div>
              <div>
                <label htmlFor="cierre-hasta" className="text-[10px] font-black uppercase text-gray-400 tracking-widest flex items-center justify-between">
                  Hasta <span className="text-gray-300 font-normal normal-case tracking-normal">incluido</span>
                </label>
                <input
                  id="cierre-hasta"
                  type="date"
                  min={form.desde || hoy}
                  value={form.hasta}
                  onChange={(e) => setForm({ ...form, hasta: e.target.value })}
                  className="w-full mt-1 p-3 bg-gray-50 border-2 border-gray-100 rounded-xl focus:border-dorado focus:outline-none font-bold text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="cierre-motivo" className="text-[10px] font-black uppercase text-gray-400 tracking-widest flex items-center justify-between">
                Motivo <span className="text-gray-300 font-normal normal-case tracking-normal">opcional, lo ven tus clientes</span>
              </label>
              <input
                id="cierre-motivo"
                type="text"
                maxLength={80}
                value={form.motivo}
                onChange={(e) => setForm({ ...form, motivo: e.target.value })}
                placeholder="Ej. vacaciones de fin de año"
                className="w-full mt-1 p-3 bg-gray-50 border-2 border-gray-100 rounded-xl focus:border-dorado focus:outline-none font-bold text-sm"
              />
            </div>

            {error && (
              <p className="flex items-start gap-2 text-xs font-bold text-red-700 bg-red-50 rounded-xl p-3" role="alert">
                <FaTriangleExclamation className="mt-0.5 shrink-0" aria-hidden="true" /> {error}
              </p>
            )}

            <button
              type="submit"
              disabled={guardando || !form.desde}
              className="w-full sm:w-auto bg-negro-barber text-dorado px-8 py-4 rounded-2xl font-black flex items-center justify-center gap-2 hover:bg-dorado hover:text-negro-barber transition-all disabled:opacity-40 uppercase tracking-widest text-xs"
            >
              <FaPlus /> {guardando ? 'Guardando…' : 'Agregar cierre'}
            </button>
          </form>

          <p className="text-xs text-gray-400 mt-4">
            Las citas que ya estaban agendadas en esos días no se cancelan solas:
            si las hay, te lo aviso al guardar para que les escribas.
          </p>
        </>
      )}
    </div>
  );
}

export default PanelCierres;
