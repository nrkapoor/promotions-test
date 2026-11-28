import { render as accountRenderer } from '@dropins/storefront-account/render.js';
import { OrdersList } from '@dropins/storefront-account/containers/OrdersList.js';
import { tryRenderAemAssetsImage } from '@dropins/tools/lib/aem/assets.js';
import { loadCSS, readBlockConfig } from '../../scripts/aem.js';
import {
  checkIsAuthenticated,
  CUSTOMER_LOGIN_PATH,
  CUSTOMER_ORDER_DETAILS_PATH,
  CUSTOMER_ORDERS_PATH,
  CUSTOMER_RETURN_DETAILS_PATH,
  UPS_TRACKING_URL,
  rootLink,
  getProductLink,
} from '../../scripts/commerce.js';

// Initialize
import '../../scripts/initializers/account.js';

export default async function decorate(block) {
  const { 'minified-view': minifiedViewConfig = 'false' } = readBlockConfig(block);
  const createProductLink = (productData) => {
    // If product is null/undefined, it's been deleted from catalog
    if (!productData?.product) {
      return rootLink('#');
    }

    // Product exists in catalog, validate it has the required fields
    const { urlKey, topLevelSku } = productData;
    if (urlKey && topLevelSku) {
      return getProductLink(urlKey, topLevelSku);
    }
    return rootLink('#');
  };

  if (!checkIsAuthenticated()) {
    window.location.href = rootLink(CUSTOMER_LOGIN_PATH);
  } else if (new URLSearchParams(window.location.search).get('tab') === 'subscriptions') {
    const col = block.closest('.column, .columns > div > div') || block.parentElement?.parentElement;
    if (col) {
      col.querySelectorAll('.commerce-addresses-wrapper, .commerce-customer-information-wrapper, .commerce-returns-list-wrapper')
        .forEach((el) => { el.hidden = true; });
      const headerTitle = col.querySelector('.commerce-account-header h1, .commerce-account-header h2');
      if (headerTitle) headerTitle.textContent = 'My Subscriptions';
    }
    await loadCSS(new URL('../commerce-subscriptions/commerce-subscriptions.css', import.meta.url).href);
    const { default: decorateSubscriptions } = await import('../commerce-subscriptions/commerce-subscriptions.js');
    block.classList.add('commerce-subscriptions');
    await decorateSubscriptions(block);
  } else {
    const ordersEl = document.createElement('div');
    block.replaceChildren(ordersEl);
    await accountRenderer.render(OrdersList, {
      minifiedView: minifiedViewConfig === 'true',
      routeTracking: ({ carrier, number }) => {
        if (carrier === 'ups') {
          return `${UPS_TRACKING_URL}?tracknum=${number}`;
        }
        return '';
      },
      routeOrdersList: () => rootLink(CUSTOMER_ORDERS_PATH),
      routeOrderDetails: (orderNumber) => rootLink(`${CUSTOMER_ORDER_DETAILS_PATH}?orderRef=${orderNumber}`),
      routeReturnDetails: ({ orderNumber, returnNumber }) => rootLink(`${CUSTOMER_RETURN_DETAILS_PATH}?orderRef=${orderNumber}&returnRef=${returnNumber}`),
      routeOrderProduct: createProductLink,
      slots: {
        OrderItemImage: (ctx) => {
          const { data, defaultImageProps } = ctx;
          const anchor = document.createElement('a');
          anchor.href = createProductLink(ctx.data);

          tryRenderAemAssetsImage(ctx, {
            alias: data.product.sku,
            imageProps: defaultImageProps,
            wrapper: anchor,

            params: {
              width: defaultImageProps.width,
              height: defaultImageProps.height,
            },
          });
        },
      },
    })(ordersEl);

    if (minifiedViewConfig === 'true') {
      const subsSection = document.createElement('div');
      subsSection.className = 'commerce-subscriptions';
      block.appendChild(subsSection);
      await loadCSS(new URL('../commerce-subscriptions/commerce-subscriptions.css', import.meta.url).href);
      const { default: decorateSubscriptions } = await import('../commerce-subscriptions/commerce-subscriptions.js');
      await decorateSubscriptions(subsSection);
    }
  }
}
