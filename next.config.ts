import type {NextConfig} from 'next';

const config: NextConfig = {
  outputFileTracingIncludes: {
    '/api/infrastructure': ['./data/infrastructure.geojson.gz'],
  },
};

export default config;
