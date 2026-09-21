import Hero from '@/components/sections/Hero';
import Pets from '@/components/sections/Pets';
import Play from '@/components/sections/Play';
import Spider from '@/components/sections/Spider';
import Create from '@/components/sections/Create';
import Light from '@/components/sections/Light';
import Download from '@/components/sections/Download';
import Footer from '@/components/sections/Footer';

/**
 * The page, in the order it is meant to be read: what they are, what they do,
 * the one that shows off, how to make your own, what it costs you, and where
 * to get it.
 */
export default function Page() {
  return (
    <main>
      <Hero />
      <Pets />
      <Play />
      <Spider />
      <Create />
      <Light />
      <Download />
      <Footer />
    </main>
  );
}
