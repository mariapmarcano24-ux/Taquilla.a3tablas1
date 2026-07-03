import React, { useState, useEffect, useMemo, useCallback } from 'react';

// -- Tipos y Configuración --
const GOOGLE_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwR_26peMKw-askyti3XVOP5kTHiGxyH35_T2bkHRdUUyxEQCj6iDhL9uHG7g6Nx2wN/exec";
const ADMIN_PASSWORD = "a3tablas123";

type SeatData = { id: string; block: 'A' | 'B' | 'C'; label: string } | null;
type RowData = { id: string; left: SeatData[]; center: SeatData[]; right: SeatData[] };

// -- Generación de la Matriz del Teatro --
function generateTheaterLayout() {
  const frontRows: RowData[] = [];
  const backRows: RowData[] = [];
  let bCounter = 1, aCounter = 1, cCounter = 1;
  let totalSeats = 0;

  // Zona Delantera: 27 filas (índices 0 a 26)
  for (let i = 0; i < 27; i++) {
    const left: SeatData[] = [];
    const center: SeatData[] = [];
    const right: SeatData[] = [];

    // Bloques Laterales (B y C): filas 0-23 tienen 3 asientos, 24-26 están vacías
    for (let j = 0; j < 3; j++) {
      if (i < 24) {
        left.push({ id: `B${bCounter}`, block: 'B', label: `B${bCounter++}` });
        right.push({ id: `C${cCounter}`, block: 'C', label: `C${cCounter++}` });
        totalSeats += 2;
      } else {
        left.push(null);
        right.push(null);
      }
    }

    // Bloque Central (A): filas 0-1 asientos extra sin número, 2-26 tienen 11 asientos numerados
    for (let j = 0; j < 11; j++) {
      if (i < 2) {
        center.push({ id: `A_extra_${i}_${j}`, block: 'A', label: '' });
        totalSeats++;
      } else {
        center.push({ id: `A${aCounter}`, block: 'A', label: `A${aCounter++}` });
        totalSeats++;
      }
    }

    frontRows.push({ id: `front-${i}`, left, center, right });
  }

  // Zona Trasera (después del pasillo): 13 filas (índices 0 a 12)
  for (let i = 0; i < 13; i++) {
    const left: SeatData[] = [];
    const center: SeatData[] = [];
    const right: SeatData[] = [];

    // Bloques Laterales (B y C): siempre 3 asientos
    for (let j = 0; j < 3; j++) {
      left.push({ id: `B${bCounter}`, block: 'B', label: `B${bCounter++}` });
      right.push({ id: `C${cCounter}`, block: 'C', label: `C${cCounter++}` });
      totalSeats += 2;
    }

    // Bloque Central (A): filas 0-11 tienen 11 asientos, fila 12 está vacía
    for (let j = 0; j < 11; j++) {
      if (i < 12) {
        center.push({ id: `A${aCounter}`, block: 'A', label: `A${aCounter++}` });
        totalSeats++;
      } else {
        center.push(null);
      }
    }

    backRows.push({ id: `back-${i}`, left, center, right });
  }

  return { frontRows, backRows, totalSeats };
}

// -- Componentes Internos --
const SeatButton = React.memo(({ seat, isOccupied, isAdmin, onToggle }: {
  seat: SeatData,
  isOccupied: boolean,
  isAdmin: boolean,
  onToggle: (id: string) => void
}) => {
  if (!seat) {
    // Espacio en blanco (placeholder) para mantener el layout grid perfecto
    return <div className="w-4 h-4 sm:w-6 sm:h-6 md:w-8 md:h-8" />;
  }

  return (
    <button
      onClick={() => onToggle(seat.id)}
      disabled={!isAdmin}
      title={`Asiento ${seat.label}`}
      className={`flex items-center justify-center w-4 h-4 sm:w-6 sm:h-6 md:w-8 md:h-8 rounded-t-lg rounded-b-sm text-[0.4rem] sm:text-[0.55rem] md:text-[0.65rem] font-mono font-bold transition-all duration-300 select-none ${
        isOccupied
          ? 'bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.8)] scale-95 z-10'
          : isAdmin
            ? 'bg-slate-800 text-slate-300 hover:bg-slate-600 hover:scale-105 active:scale-95 cursor-pointer'
            : 'bg-slate-800 text-slate-500 cursor-default'
      }`}
    >
      {seat.label}
    </button>
  );
});

const ShieldIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
);

const UserIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
);

// -- Aplicación Principal --
export default function App() {
  const { frontRows, backRows, totalSeats } = useMemo(() => generateTheaterLayout(), []);
  const [occupied, setOccupied] = useState<Set<string>>(new Set());
  const [isAdmin, setIsAdmin] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // 1. Cargar estado inicial
  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      try {
        const res = await fetch(`${GOOGLE_APPS_SCRIPT_URL}?action=getSeats`);
        const data = await res.json();
        
        if (isMounted && Array.isArray(data)) {
          setOccupied(new Set(data));
          localStorage.setItem('theater_seats', JSON.stringify(data));
        }
      } catch (e) {
        console.error("Fallo al conectar con Google Apps Script. Usando caché local.", e);
        if (isMounted) {
          const local = localStorage.getItem('theater_seats');
          if (local) {
            try {
              setOccupied(new Set(JSON.parse(local)));
            } catch (err) {}
          }
        }
      }
    };

    loadData();
    return () => { isMounted = false; };
  }, []);

  // 2. Manejador para alternar asientos
  const toggleSeat = useCallback((id: string) => {
    if (!isAdmin) return;

    setOccupied(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);

      const newOccupiedArray = Array.from(next);

      // Guardar en caché local de inmediato por robustez
      localStorage.setItem('theater_seats', JSON.stringify(newOccupiedArray));

      // Sincronizar asíncronamente con Google Apps Script
      fetch(GOOGLE_APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'toggleSeat', seatId: id, occupied: next.has(id) })
      }).catch(e => console.error("Error sincronizando asiento con el servidor.", e));

      return next;
    });
  }, [isAdmin]);

  // 3. Manejador de Login de Administrador
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === ADMIN_PASSWORD) {
      setIsAdmin(true);
      setShowLogin(false);
      setPassword('');
      setError('');
    } else {
      setError('Contraseña incorrecta');
    }
  };

  const occupiedCount = occupied.size;
  const freeCount = totalSeats - occupiedCount;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-blue-500/30">
      
      {/* Navbar Superior */}
      <header className="sticky top-0 z-50 bg-slate-950/80 backdrop-blur-md border-b border-slate-800 px-4 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)] animate-pulse"></span>
            Reserva Teatral
          </h1>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 mt-2">
            <p className="text-sm text-slate-400 font-mono tracking-tight">
              Totales: {totalSeats} <span className="opacity-40 px-1">|</span> 
              <span className="text-red-400 font-medium">Ocupados: {occupiedCount}</span> <span className="opacity-40 px-1">|</span> 
              <span className="text-slate-300 font-medium">Libres: {freeCount}</span>
            </p>
            <div className="hidden sm:block w-px h-4 bg-slate-700"></div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-t-[4px] rounded-b-[2px] bg-slate-800 border border-slate-700"></div>
                <span className="text-slate-400">Libre</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-t-[4px] rounded-b-[2px] bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]"></div>
                <span className="text-slate-200">Ocupado</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex bg-slate-900 rounded-lg p-1 border border-slate-800 self-start md:self-auto">
          <button
            onClick={() => setIsAdmin(false)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${!isAdmin ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <UserIcon /> Vista Cliente
          </button>
          <button
            onClick={() => !isAdmin && setShowLogin(true)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${isAdmin ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <ShieldIcon /> Vista Admin
          </button>
        </div>
      </header>

      {/* Modal de Login (Admin) */}
      {showLogin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
          <form onSubmit={handleLogin} className="bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-700 shadow-2xl w-full max-w-sm">
            <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
              <ShieldIcon /> Acceso Administrativo
            </h2>
            <p className="text-sm text-slate-400 mb-6">Ingresa la contraseña para gestionar la disponibilidad de los asientos.</p>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña..."
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-2"
              autoFocus
            />
            {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

            <div className="flex gap-3 mt-6">
              <button 
                type="button" 
                onClick={() => {setShowLogin(false); setPassword(''); setError('');}} 
                className="flex-1 py-3 px-4 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 font-medium transition-colors"
              >
                Cancelar
              </button>
              <button 
                type="submit" 
                className="flex-1 py-3 px-4 rounded-lg bg-blue-600 text-white hover:bg-blue-500 font-medium transition-colors shadow-lg shadow-blue-500/20"
              >
                Ingresar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Layout Principal de la Sala */}
      <main className="max-w-7xl mx-auto px-2 sm:px-6 py-8 pb-32 overflow-x-hidden">

        {/* Gráfico del Escenario */}
        <div className="w-full max-w-3xl mx-auto h-16 sm:h-24 bg-gradient-to-b from-blue-900/40 to-slate-950 rounded-t-[50%] border-t-[3px] border-blue-500/50 shadow-[0_-10px_40px_rgba(59,130,246,0.15)] flex items-end justify-center pb-3 mb-16 relative">
          <span className="text-blue-300 font-semibold tracking-[0.4em] uppercase text-xs sm:text-sm drop-shadow-[0_0_8px_rgba(59,130,246,0.8)]">
            Escenario
          </span>
        </div>

        {/* Contenedor de Asientos Desplazable */}
        <div className="w-full overflow-x-auto custom-scrollbar pb-8">
          <div className="min-w-max flex flex-col items-center gap-1 sm:gap-1.5 md:gap-2 px-4 relative">

            {/* Overlay de Pasillos Verticales */}
            <div className="absolute inset-0 flex flex-col items-center pointer-events-none z-0">
              <div className="flex gap-4 sm:gap-6 md:gap-12 h-full">
                <div className="grid grid-cols-3 gap-1 sm:gap-1.5 md:gap-2 invisible">
                  <div className="w-4 sm:w-6 md:w-8"></div><div className="w-4 sm:w-6 md:w-8"></div><div className="w-4 sm:w-6 md:w-8"></div>
                </div>
                
                <div className="grid grid-cols-11 gap-1 sm:gap-1.5 md:gap-2 invisible relative">
                  {Array.from({ length: 11 }).map((_, i) => <div key={i} className="w-4 sm:w-6 md:w-8"></div>)}
                  
                  <div className="absolute top-0 bottom-0 -left-2 sm:-left-3 md:-left-6 flex items-center justify-center w-0 overflow-visible visible opacity-50">
                    <span className="absolute whitespace-nowrap -rotate-90 font-mono tracking-[0.4em] text-lg sm:text-2xl font-black text-slate-700">PASILLO IZQUIERDO</span>
                  </div>
                  
                  <div className="absolute top-0 bottom-0 -right-2 sm:-right-3 md:-right-6 flex items-center justify-center w-0 overflow-visible visible opacity-50">
                    <span className="absolute whitespace-nowrap -rotate-90 font-mono tracking-[0.4em] text-lg sm:text-2xl font-black text-slate-700">PASILLO DERECHO</span>
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-1 sm:gap-1.5 md:gap-2 invisible">
                  <div className="w-4 sm:w-6 md:w-8"></div><div className="w-4 sm:w-6 md:w-8"></div><div className="w-4 sm:w-6 md:w-8"></div>
                </div>
              </div>
            </div>

            {/* Renderizado Zona Delantera */}
            {frontRows.map((row) => (
              <div key={row.id} className="flex gap-4 sm:gap-6 md:gap-12 items-center relative z-10">
                <div className="grid grid-cols-3 gap-1 sm:gap-1.5 md:gap-2">
                  {row.left.map((seat, idx) => <SeatButton key={`l-${idx}`} seat={seat} isOccupied={seat ? occupied.has(seat.id) : false} isAdmin={isAdmin} onToggle={toggleSeat} />)}
                </div>
                <div className="grid grid-cols-11 gap-1 sm:gap-1.5 md:gap-2">
                  {row.center.map((seat, idx) => <SeatButton key={`c-${idx}`} seat={seat} isOccupied={seat ? occupied.has(seat.id) : false} isAdmin={isAdmin} onToggle={toggleSeat} />)}
                </div>
                <div className="grid grid-cols-3 gap-1 sm:gap-1.5 md:gap-2">
                  {row.right.map((seat, idx) => <SeatButton key={`r-${idx}`} seat={seat} isOccupied={seat ? occupied.has(seat.id) : false} isAdmin={isAdmin} onToggle={toggleSeat} />)}
                </div>
              </div>
            ))}

            {/* Separador: Pasillo Principal */}
            <div className="w-[110%] -ml-[5%] my-6 sm:my-10 relative flex items-center justify-center z-10">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t-[2px] border-dashed border-slate-700"></div>
              </div>
              <div className="relative bg-slate-950 px-4 sm:px-8 py-2 rounded-full border border-slate-800 text-slate-400 font-mono text-xs sm:text-sm tracking-[0.3em] uppercase shadow-md">
                Pasillo Principal
              </div>
            </div>

            {/* Renderizado Zona Trasera */}
            {backRows.map((row) => (
              <div key={row.id} className="flex gap-4 sm:gap-6 md:gap-12 items-center relative z-10">
                <div className="grid grid-cols-3 gap-1 sm:gap-1.5 md:gap-2">
                  {row.left.map((seat, idx) => <SeatButton key={`l-${idx}`} seat={seat} isOccupied={seat ? occupied.has(seat.id) : false} isAdmin={isAdmin} onToggle={toggleSeat} />)}
                </div>
                <div className="grid grid-cols-11 gap-1 sm:gap-1.5 md:gap-2">
                  {row.center.map((seat, idx) => <SeatButton key={`c-${idx}`} seat={seat} isOccupied={seat ? occupied.has(seat.id) : false} isAdmin={isAdmin} onToggle={toggleSeat} />)}
                </div>
                <div className="grid grid-cols-3 gap-1 sm:gap-1.5 md:gap-2">
                  {row.right.map((seat, idx) => <SeatButton key={`r-${idx}`} seat={seat} isOccupied={seat ? occupied.has(seat.id) : false} isAdmin={isAdmin} onToggle={toggleSeat} />)}
                </div>
              </div>
            ))}

          </div>
        </div>

      </main>

      {/* Marca de agua / Etiqueta de esquina */}
      <div className="fixed bottom-4 right-4 md:bottom-8 md:right-8 z-40 pointer-events-none opacity-50 select-none">
        <div className="bg-slate-900/80 backdrop-blur-sm border border-slate-800 px-4 py-2 rounded-full shadow-lg flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_6px_rgba(59,130,246,0.8)]"></div>
          <span className="text-xs font-black tracking-[0.2em] text-slate-400 uppercase">
            Academia A3Tablas
          </span>
        </div>
      </div>

      {/* Estilos para el scrollbar horizontal (evita dependencias de CSS externo o plugins extras) */}
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { height: 10px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #020617; border-radius: 8px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 8px; border: 2px solid #020617; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #334155; }
      `}} />
    </div>
  );
}
