export default function ApplicationLogo({
    className = '',
    variant = 'light',
    tagline = false,
    ...props
}) {
    return (
        <span
            role="img"
            aria-label="Smart.corp"
            className={`brand-logo brand-logo--${variant} ${className}`}
            {...props}
        >
            <span
                className="brand-logo__mark"
                aria-hidden="true"
                style={{
                    WebkitMaskImage: "url('/images/logo-smartcorp.png')",
                    maskImage: "url('/images/logo-smartcorp.png')",
                }}
            />
            {tagline && (
                <span className="brand-logo__tagline" aria-hidden="true">
                    System Enterprise
                </span>
            )}
        </span>
    );
}
