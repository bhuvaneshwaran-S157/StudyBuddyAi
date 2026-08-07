export default function Card({ children, className = '' }) {
  return <div className={`rounded-xl bg-white p-8 shadow-md ${className}`}>{children}</div>
}
