export default {
  projects: [
    {
      displayName: 'api',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/integration/*.integration.test.js'],
      transform: {},
    },
    {
      displayName: 'frontend',
      testEnvironment: 'jsdom',
      testMatch: ['<rootDir>/tests/integration/frontend/**/*.integration.test.jsx'],
      extensionsToTreatAsEsm: ['.jsx'],
      transform: {
        '^.+\\.jsx?$': [
          'babel-jest',
          {
            presets: [['@babel/preset-react', { runtime: 'automatic' }]],
          },
        ],
      },
      moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/src/$1',
      },
      setupFiles: ['<rootDir>/tests/setup/browser-globals.js'],
      setupFilesAfterEnv: ['<rootDir>/tests/setup/frontend.js'],
    },
  ],
};
