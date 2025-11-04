import LogoutButton from './LogoutButton';
import { readSessionCookie, verifySession } from '@/lib/auth';

export default async function Topbar() {
  const tok = readSessionCookie();
  let name = '';
  if (tok) {
    try { name = (await verifySession(tok)).name || ''; } catch {}
  }
  return (
    <div className="sticky top-0 z-40 bg-white/80 backdrop-blur border-b">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        <div className="text-sm text-gray-600 truncate">GTQ · America/Guatemala</div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-700">{name}</span>
          <LogoutButton />
        </div>
      </div>
    </div>
  );
}
