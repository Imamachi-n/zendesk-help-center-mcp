import DefaultTheme from 'vitepress/theme';
import { h } from 'vue';
import dark from '../../images/top-dark.png';
import light from '../../images/top.png';
import './style.css';

const picture = (src, name) =>
  h('img', {
    src,
    class: `hero-picture ${name}`,
    alt: '変更前と変更後が左右に並んだプレビュー画面',
  });

export default {
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'home-hero-image': () => [picture(light, 'in-light'), picture(dark, 'in-dark')],
    }),
};
