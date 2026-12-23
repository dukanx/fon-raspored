import type { NextConfig } from "next";

// Statički izvoz (out/) za Cloudflare Pages: sve strane su klijentske, a
// serverski deo (notifikacije, feedback, AI razlog) je u functions/api.
// Headeri su u public/_headers, jer next.config headers() ne važi uz izvoz.
const nextConfig: NextConfig = {
  output: "export",
  // Optimizacija slika traži Next server; slike se serviraju kakve jesu.
  images: { unoptimized: true },
  // Samo za `next dev`: telefon u kućnoj mreži (192.168.0.x) sme da učita dev
  // JS i HMR. Bez ovoga Next 16 blokira te zahteve i strana ostane na kosturu.
  allowedDevOrigins: ["192.168.0.*"],
};

export default nextConfig;
