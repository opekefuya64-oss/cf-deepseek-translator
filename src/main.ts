import { classicTheme, legacyTheme } from './themes/classic/index';
import { antigravityTheme } from './themes/antigravity/index';
import { ThemeManager } from './themes/manager';
import { createLiquidGlass } from './themes/liquid-glass/index';
import { bootstrap } from './bootstrap';
const theme = new ThemeManager();
theme.register(classicTheme).register(antigravityTheme).register(createLiquidGlass()).register(legacyTheme);
bootstrap(theme);
