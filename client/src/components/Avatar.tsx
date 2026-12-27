const COLORS = ['bg-brand', 'bg-teal-700', 'bg-orange-700', 'bg-violet-700', 'bg-rose-700', 'bg-ink']

function Avatar({ id, name, large = false }: { id: number; name: string; large?: boolean }) {
  const initials = name.split(' ').map((word) => word[0]).slice(0, 2).join('')
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-2xl font-extrabold text-white ${COLORS[id % COLORS.length]} ${
        large ? 'size-20 text-3xl' : 'size-12 text-lg'
      }`}
    >
      {initials}
    </span>
  )
}

export default Avatar
