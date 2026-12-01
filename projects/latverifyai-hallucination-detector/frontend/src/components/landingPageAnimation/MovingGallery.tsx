import { motion } from "motion/react";
import { useRef, useEffect, useState } from "react";


// AI-generated images created with ChatGPT Image Generation (Jun 14, 2026)
// Theme: AI verification, hallucination detection, and LLM safety concepts
const images = [
  "/gallery/ChatGPT Image Jun 14, 2026, 01_57_41 AM.png",
  "/gallery/ChatGPT Image Jun 14, 2026, 02_23_39 AM.png",
  "/gallery/ChatGPT Image Jun 14, 2026, 02_24_55 AM.png",
  "/gallery/ChatGPT Image Jun 14, 2026, 02_26_01 AM.png",
  "/gallery/ChatGPT Image Jun 14, 2026, 02_27_19 AM.png",
  "/gallery/ChatGPT Image Jun 14, 2026, 02_28_34 AM.png",
  "/gallery/ChatGPT Image Jun 14, 2026, 02_29_45 AM.png",
  "/gallery/ChatGPT Image Jun 14, 2026, 02_30_46 AM.png",
  "/gallery/ChatGPT Image Jun 14, 2026, 02_31_58 AM.png",
  "/gallery/ChatGPT Image Jun 14, 2026, 02_47_03 AM.png",
];

function GalleryColumn({
  imgs,
  direction,
  duration,
}: {
  imgs: string[];
  direction: "up" | "down";
  duration: number;
}) {
  const colRef = useRef<HTMLDivElement>(null);
  const [scrollHeight, setScrollHeight] = useState(2000);

  useEffect(() => {
    if (colRef.current) {
      // half the height since we duplicated the images
      setScrollHeight(colRef.current.scrollHeight / 2);
    }
  }, []);

  return (
    <div className="overflow-hidden h-full">
      <motion.div
        ref={colRef}
        className="flex flex-col gap-4"
        animate={{
          y: direction === "up" ? [0, -scrollHeight] : [-scrollHeight, 0],
        }}
        transition={{
          y: {
            repeat: Infinity,
            repeatType: "loop",
            duration,
            ease: "linear",
          },
        }}
      >
        {imgs.map((img, idx) => (
          <div key={idx} className="w-full flex-shrink-0" style={{ height: "260px" }}>
            <img
              src={img}
              alt=""
              className="w-full h-full object-cover rounded-lg"
            />
          </div>
        ))}
      </motion.div>
    </div>
  );
}

export function MovingGallery() {
  const duplicatedImages = [...images, ...images];
  const col3 = [...duplicatedImages.slice(5), ...duplicatedImages.slice(0, 5)];

  return (
    <div className="absolute inset-0 overflow-hidden opacity-20">
      <div className="grid grid-cols-3 gap-4 h-full px-2">
        <GalleryColumn imgs={duplicatedImages} direction="up" duration={40} />
        <GalleryColumn imgs={[...duplicatedImages].reverse()} direction="down" duration={35} />
        <GalleryColumn imgs={col3} direction="up" duration={45} />
      </div>
    </div>
  );
}