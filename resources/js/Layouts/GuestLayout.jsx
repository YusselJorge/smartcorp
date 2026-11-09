import ApplicationLogo from '@/Components/ApplicationLogo';
import { Link } from '@inertiajs/react';

export default function GuestLayout({ children }) {
    return (
        <div className="flex min-h-screen flex-col items-center bg-[#0B192C] bg-[radial-gradient(ellipse_at_top,_rgba(0,168,150,0.24),_transparent_60%),radial-gradient(ellipse_at_bottom_right,_rgba(109,40,217,0.18),_transparent_55%)] px-4 py-12 sm:justify-center">
            <div>
                <Link href="/">
                    <ApplicationLogo variant="dark" tagline className="w-[260px]" />
                </Link>
            </div>

            <div className="mt-8 w-full overflow-hidden rounded-2xl border-t-4 border-[#00A896] bg-white px-6 py-6 shadow-2xl shadow-black/20 sm:max-w-md">
                {children}
            </div>
        </div>
    );
}
