export default function Checkbox({ className = '', ...props }) {
    return (
        <input
            {...props}
            type="checkbox"
            className={
                'rounded border-slate-300 text-[#007f72] shadow-sm focus:ring-[#00A896] ' +
                className
            }
        />
    );
}
