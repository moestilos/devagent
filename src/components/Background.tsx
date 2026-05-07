'use client'

export default function Background() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden bg-zinc-950">

      {/* Grid */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `
            linear-gradient(rgba(16,185,129,1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(16,185,129,1) 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px',
        }}
      />

      {/* Orb top-left */}
      <div
        className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full opacity-[0.12]"
        style={{
          background: 'radial-gradient(circle, #10b981 0%, transparent 70%)',
          animation: 'orbFloat1 18s ease-in-out infinite',
        }}
      />

      {/* Orb top-right */}
      <div
        className="absolute -top-20 -right-32 w-[500px] h-[500px] rounded-full opacity-[0.07]"
        style={{
          background: 'radial-gradient(circle, #3b82f6 0%, transparent 70%)',
          animation: 'orbFloat2 24s ease-in-out infinite',
        }}
      />

      {/* Orb bottom-center */}
      <div
        className="absolute -bottom-60 left-1/2 -translate-x-1/2 w-[700px] h-[500px] rounded-full opacity-[0.08]"
        style={{
          background: 'radial-gradient(circle, #10b981 0%, transparent 70%)',
          animation: 'orbFloat3 20s ease-in-out infinite',
        }}
      />

      {/* Scanline shimmer */}
      <div
        className="absolute inset-0 opacity-[0.015] pointer-events-none"
        style={{
          backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.3) 2px, rgba(255,255,255,0.3) 3px)',
          backgroundSize: '100% 4px',
        }}
      />

      {/* Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.6) 100%)',
        }}
      />

      <style>{`
        @keyframes orbFloat1 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33%       { transform: translate(60px, -40px) scale(1.08); }
          66%       { transform: translate(-30px, 60px) scale(0.95); }
        }
        @keyframes orbFloat2 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33%       { transform: translate(-80px, 50px) scale(1.05); }
          66%       { transform: translate(40px, -60px) scale(0.97); }
        }
        @keyframes orbFloat3 {
          0%, 100% { transform: translateX(-50%) scale(1); }
          50%       { transform: translateX(-50%) translateY(-40px) scale(1.1); }
        }
      `}</style>
    </div>
  )
}
