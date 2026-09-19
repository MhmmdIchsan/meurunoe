const EmptyState = ({ icon = '📭', title, message, colSpan }) => {
  return (
    <tr>
      <td colSpan={colSpan} className="px-6 py-16 text-center">
        <div className="text-5xl mb-3">{icon}</div>
        <p className="text-slate-500 dark:text-slate-400 font-semibold">{title}</p>
        {message && <p className="text-slate-400 dark:text-slate-500 text-sm mt-1">{message}</p>}
      </td>
    </tr>
  );
};

export default EmptyState;