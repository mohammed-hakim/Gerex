import { Link, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

export default function AppLayout({ children }) {
    const { flash } = usePage().props;
    const { url } = usePage();
    const [message, setMessage] = useState(null);

    useEffect(() => {
        if (flash?.success) {
            setMessage({ type: 'success', text: flash.success });
        } else if (flash?.error) {
            setMessage({ type: 'error', text: flash.error });
        }
    }, [flash]);

    useEffect(() => {
        if (!message) return;
        const timer = setTimeout(() => setMessage(null), 3500);
        return () => clearTimeout(timer);
    }, [message]);

    const isActive = (path) => (url ?? '').startsWith(path);

    return (
        <div className="app-shell">
            <header className="app-header">
                <div className="app-header-inner">
                    <Link href="/products" className="brand" aria-label="Gerex home">
                        <span className="brand-mark" aria-hidden="true">
                            <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
                                <path d="M5 7.5h14M5 12h14M5 16.5h8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                                <circle cx="18" cy="16.5" r="1" fill="currentColor" />
                            </svg>
                        </span>
                        <span className="brand-name">Gerex</span>
                    </Link>
                    <nav className="app-nav" aria-label="Main navigation">
                        <NavLink href="/products" active={isActive('/products')}>
                            Products
                        </NavLink>
                        <NavLink href="/families" active={isActive('/families')}>
                            Families
                        </NavLink>
                        <NavLink href="/product-features" active={isActive('/product-features')}>
                            Attributes
                        </NavLink>
                    </nav>
                </div>
            </header>

            <main className="app-main">
                {message && (
                    <div
                        className={`flash-message ${message.type === 'error' ? 'flash-message-error' : ''}`}
                        role={message.type === 'error' ? 'alert' : 'status'}
                    >
                        {message.text}
                    </div>
                )}
                {children}
            </main>
        </div>
    );
}

function NavLink({ href, active, children }) {
    return (
        <Link
            href={href}
            className={`nav-link ${active ? 'nav-link-active' : ''}`}
        >
            {children}
        </Link>
    );
}
