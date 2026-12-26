import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const appBuildId = Date.now().toString(36);

function emitVersionManifestPlugin(buildId: string): Plugin {
  return {
    name: 'emit-version-manifest',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({
          buildId,
          builtAt: new Date().toISOString(),
        }),
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), emitVersionManifestPlugin(appBuildId)],
  define: {
    __APP_BUILD_ID__: JSON.stringify(appBuildId),
  },
});
