import { useMotionValue, motion, useMotionTemplate } from "framer-motion";
import React, { MouseEvent, HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface SmokeCardProps extends HTMLAttributes<HTMLDivElement> {
    children?: React.ReactNode;
}

export default function SmokeCard({ className, children, ...props }: SmokeCardProps) {
    let mouseX = useMotionValue(0);
    let mouseY = useMotionValue(0);

    function handleMouseMove({
        currentTarget,
        clientX,
        clientY,
    }: MouseEvent<HTMLDivElement>) {
        let { left, top } = currentTarget.getBoundingClientRect();
        mouseX.set(clientX - left);
        mouseY.set(clientY - top);
    }

    return (
        <div
            className={cn("group relative bg-black/40 border border-white/10 overflow-hidden", className)}
            onMouseMove={handleMouseMove}
            {...props}
        >
            <motion.div
                className="pointer-events-none absolute -inset-px rounded-xl opacity-0 transition duration-300 group-hover:opacity-100"
                style={{
                    background: useMotionTemplate`
            radial-gradient(
              400px circle at ${mouseX}px ${mouseY}px,
              rgba(130, 81, 238, 0.25),
              transparent 80%
            )
          `,
                }}
            />
            <motion.div
                className="pointer-events-none absolute -inset-px rounded-xl opacity-0 transition duration-500 group-hover:opacity-60 mix-blend-screen blur-[50px]"
                style={{
                    background: useMotionTemplate`
            radial-gradient(
              250px circle at ${mouseX}px ${mouseY}px,
              rgba(255, 255, 255, 0.2),
              transparent 80%
            )
          `,
                }}
            />
            <motion.div
                className="pointer-events-none absolute inset-0 opacity-0 transition duration-700 delay-75 group-hover:opacity-30 blur-[80px]"
                style={{
                    background: useMotionTemplate`
            radial-gradient(
              300px circle at calc(${mouseX}px - 20px) calc(${mouseY}px + 20px),
              rgba(79, 70, 229, 0.3),
              transparent 80%
            )
          `,
                }}
            />
            {children}
        </div>
    );
}
