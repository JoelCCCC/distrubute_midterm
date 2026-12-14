import { useEffect, useState } from 'react';
import { PresentationShell } from './components/PresentationShell';
import { SCENES_META } from './data/scenesMeta';
import { Scene01Hero } from './scenes/Scene01Hero';
import { Scene02Comparison } from './scenes/Scene02Comparison';
import { Scene03DataModel } from './scenes/Scene03DataModel';
import { Scene04TokenRing } from './scenes/Scene04TokenRing';
import { Scene05Replication } from './scenes/Scene05Replication';
import { Scene06Consistency } from './scenes/Scene06Consistency';
import { Scene07StorageEngine } from './scenes/Scene07StorageEngine';
import { Scene08MultiDC } from './scenes/Scene08MultiDC';
import { Scene09Sandbox } from './scenes/Scene09Sandbox';

function parseSceneFromHash(): number {
  const match = window.location.hash.match(/^#scene-(\d+)$/);
  if (!match) return 0;
  const parsed = parseInt(match[1], 10) - 1;
  if (parsed >= 0 && parsed < SCENES_META.length) return parsed;
  return 0;
}

export default function App() {
  const [sceneIndex, setSceneIndex] = useState<number>(() => parseSceneFromHash());

  useEffect(() => {
    const onHashChange = () => setSceneIndex(parseSceneFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleSelectScene = (index: number) => {
    const clamped = Math.max(0, Math.min(SCENES_META.length - 1, index));
    setSceneIndex(clamped);
    window.location.hash = `scene-${clamped + 1}`;
  };

  const renderScene = () => {
    switch (sceneIndex) {
      case 0:
        return <Scene01Hero />;
      case 1:
        return <Scene02Comparison />;
      case 2:
        return <Scene03DataModel />;
      case 3:
        return <Scene04TokenRing />;
      case 4:
        return <Scene05Replication />;
      case 5:
        return <Scene06Consistency />;
      case 6:
        return <Scene07StorageEngine />;
      case 7:
        return <Scene08MultiDC />;
      case 8:
        return <Scene09Sandbox />;
      default:
        return <Scene01Hero />;
    }
  };

  return (
    <PresentationShell
      currentSceneIndex={sceneIndex}
      onSelectScene={handleSelectScene}
    >
      {renderScene()}
    </PresentationShell>
  );
}
