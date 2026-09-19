const PageHeader = ({ icon, iconBg = 'from-indigo-600 to-pink-500 shadow-indigo-600/20', title, subtitle, children }) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div className="flex items-center gap-4">
        {icon && (
          <div className={`w-12 h-12 shrink-0 rounded-2xl bg-gradient-to-br ${iconBg} text-white flex items-center justify-center text-2xl shadow-lg`}>
            {icon}
          </div>
        )}
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">{title}</h1>
          {subtitle && (
            <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium text-sm sm:text-base">{subtitle}</p>
          )}
        </div>
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      )}
    </div>
  );
};

export default PageHeader;