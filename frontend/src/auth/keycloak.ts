import Keycloak from 'keycloak-js';

const keycloak = new Keycloak({
  url: 'http://localhost:8088',
  realm: 'quickbite',
  clientId: 'quickbite-app',
});

export default keycloak;
