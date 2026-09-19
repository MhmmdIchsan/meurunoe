const Alert = ({ type = 'info', message, onClose }) => {
  const typeStyles = {
    success: 'bg-green-50/80 border-green-200 text-green-800 dark:bg-green-950/40 dark:border-green-800/60 dark:text-green-300',
    error: 'bg-red-50/80 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800/60 dark:text-red-300',
    warning: 'bg-yellow-50/80 border-yellow-200 text-yellow-800 dark:bg-yellow-950/40 dark:border-yellow-800/60 dark:text-yellow-300',
    info: 'bg-blue-50/80 border-blue-200 text-blue-800 dark:bg-blue-950/40 dark:border-blue-800/60 dark:text-blue-300'
  };

  const icons = {
    success: '✅',
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️'
  };

  return (
    <div className={`border rounded-2xl p-4 mb-4 flex items-start justify-between backdrop-blur-md transition-colors ${typeStyles[type]}`}>
      <div className="flex items-start gap-3">
        <span className="text-lg">{icons[type]}</span>
        <p className="text-sm font-semibold whitespace-pre-line">{message}</p>
      </div>
      {onClose && (
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
};

export default Alert;
