import config from '@campusinfo/config/eslint';
import nextVitals from 'eslint-config-next/core-web-vitals';

const eslintConfig = [...config, ...nextVitals];

export default eslintConfig;
