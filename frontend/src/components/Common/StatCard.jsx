const GRADIENTS = {
  indigo: 'from-indigo-600 to-purple-600',
  blue: 'from-blue-500 to-indigo-600',
  emerald: 'from-emerald-500 to-teal-600',
  amber: 'from-amber-500 to-orange-600',
  rose: 'from-rose-500 to-red-500',
  purple: 'from-purple-500 to-fuchsia-600',
  cyan: 'from-cyan-500 to-blue-600',
};

const StatCard = ({ label, value, sub, color = 'indigo', icon }) => {
  const bg = GRADIENTS[color] || GRADIENTS.indigo;

  return (
    <div className={`card p-5 bg-gradient-to-br ${bg} text-white border-0 shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden`}>
      <div className="absolute -top-6 -right-6 w-24 h-24 bg-white/10 rounded-full blur-2xl pointer-events-none" />
      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold opacity-90 truncate">{label}</p>
          {icon && <span className="text-xl opacity-90">{icon}</span>}
        </div>
        <p className="text-3xl font-black mt-1.5">{value}</p>
        {sub && <p className="text-xs font-medium opacity-75 mt-1">{sub}</p>}
      </div>
    </div>
  );
};

export default StatCard;