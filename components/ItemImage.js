import { Dumbbell } from './Reps';

export default function ItemImage({ item }) {
  return (
    <div className="item__img">
      {item.image_url ? <img src={item.image_url} alt="" loading="lazy" /> : <Dumbbell />}
    </div>
  );
}
