const levels = [
  { label: 'Very weak', color: 'bg-red-500' },
  { label: 'Weak', color: 'bg-orange-500' },
  { label: 'Fair', color: 'bg-yellow-500' },
  { label: 'Good', color: 'bg-blue-500' },
  { label: 'Strong', color: 'bg-emerald-500' }
];

export default function PasswordStrength({ score = 0 }) {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.min(score, 4)) : 0;

  return (
    <div className="mt-2">
      <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`h-full ${levels[safeScore].color} transition-all`}
          style={{ width: `${(safeScore + 1) * 20}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-gray-600">Password strength: {levels[safeScore].label}</p>
    </div>
  );
}
