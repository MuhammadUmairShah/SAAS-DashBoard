export default function Avatar({ name, photoURL }) {
  return (
    <span className="grid size-9 flex-none place-items-center overflow-hidden rounded-full bg-emerald-400 text-xs font-bold text-emerald-950">
      {photoURL ? <img src={photoURL} alt="" className="size-full object-cover" /> : name.slice(0, 2).toUpperCase()}
    </span>
  );
}
