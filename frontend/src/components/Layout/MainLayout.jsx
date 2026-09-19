import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';

const MainLayout = () => {
  return (
    <div className="flex min-h-screen bg-background dark:bg-slate-950 text-text dark:text-slate-100 transition-colors duration-200">
      <Sidebar />
      
      <div className="flex-1 flex flex-col min-w-0">
        <Header />
        
        <main className="flex-1 p-6 sm:p-8 overflow-y-auto">
          <Outlet />
        </main>
        
        <footer className="bg-surface dark:bg-slate-900 border-t border-border dark:border-slate-800 px-6 py-4 text-center text-sm text-text-light dark:text-slate-400">
          &copy; {new Date().getFullYear()} Meurunoe SIM Sekolah. All rights reserved.
        </footer>
      </div>
    </div>
  );
};

export default MainLayout;
