import "node:module";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
// src/shared/csp.ts
function contentSecurityPolicy(isDevServer) {
	const inline = isDevServer ? " 'unsafe-inline'" : "";
	return [
		"default-src 'none'",
		`script-src 'self'${inline}`,
		`style-src 'self'${inline}`,
		"img-src 'self' data:",
		"font-src 'self'",
		isDevServer ? "connect-src 'self' ws://localhost:*" : "connect-src 'none'",
		"object-src 'none'",
		"frame-src 'none'",
		"base-uri 'none'",
		"form-action 'none'"
	].join("; ");
}
// electron.vite.config.ts
const shared = resolve(import.meta.dirname, "src/shared");
var electron_vite_config_default = defineConfig({
	main: { resolve: { alias: { "@shared": shared } } },
	preload: {
		resolve: { alias: { "@shared": shared } },
		build: {
			externalizeDeps: false,
			rollupOptions: { output: {
				format: "cjs",
				entryFileNames: "[name].cjs"
			} }
		}
	},
	renderer: {
		resolve: { alias: {
			"@": resolve(import.meta.dirname, "src/renderer"),
			"@shared": shared
		} },
		plugins: [
			react(),
			tailwindcss(),
			{
				name: "kothon-csp",
				transformIndexHtml: (_html, context) => [{
					tag: "meta",
					attrs: {
						"http-equiv": "Content-Security-Policy",
						content: contentSecurityPolicy(context.server !== void 0)
					},
					injectTo: "head-prepend"
				}]
			}
		],
		build: {
			assetsInlineLimit: 0,
			rollupOptions: { input: {
				index: resolve(import.meta.dirname, "src/renderer/index.html"),
				overlay: resolve(import.meta.dirname, "src/renderer/overlay.html"),
				edit: resolve(import.meta.dirname, "src/renderer/edit.html")
			} }
		}
	}
});
export { electron_vite_config_default as default };

//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiZWxlY3Ryb24udml0ZS5jb25maWcuanMiLCJuYW1lcyI6W10sInNvdXJjZXMiOlsiRDovV29ya1N0YXRpb24vUEVSU09OQUwvUHJvamVjdHMva290aG9uL3NyYy9zaGFyZWQvY3NwLnRzIiwiRDovV29ya1N0YXRpb24vUEVSU09OQUwvUHJvamVjdHMva290aG9uL2VsZWN0cm9uLnZpdGUuY29uZmlnLnRzIl0sInNvdXJjZXNDb250ZW50IjpbIi8qKlxuICogQ29udGVudCBTZWN1cml0eSBQb2xpY3kgZm9yIGV2ZXJ5IHJlbmRlcmVyIHBhZ2UuIFRoZSBkZXZlbG9wbWVudCBwb2xpY3kgb25seVxuICogYWRkcyB3aGF0IFZpdGUgaG90IHJlbG9hZCBuZWVkczsgcGFja2FnZWQgYnVpbGRzIGFsd2F5cyBnZXQgdGhlIHN0cmljdCBvbmUuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb250ZW50U2VjdXJpdHlQb2xpY3koaXNEZXZTZXJ2ZXI6IGJvb2xlYW4pOiBzdHJpbmcge1xuICBjb25zdCBpbmxpbmUgPSBpc0RldlNlcnZlciA/IFwiICd1bnNhZmUtaW5saW5lJ1wiIDogJydcbiAgY29uc3QgZGlyZWN0aXZlcyA9IFtcbiAgICBcImRlZmF1bHQtc3JjICdub25lJ1wiLFxuICAgIGBzY3JpcHQtc3JjICdzZWxmJyR7aW5saW5lfWAsXG4gICAgYHN0eWxlLXNyYyAnc2VsZicke2lubGluZX1gLFxuICAgIFwiaW1nLXNyYyAnc2VsZicgZGF0YTpcIixcbiAgICBcImZvbnQtc3JjICdzZWxmJ1wiLFxuICAgIGlzRGV2U2VydmVyID8gXCJjb25uZWN0LXNyYyAnc2VsZicgd3M6Ly9sb2NhbGhvc3Q6KlwiIDogXCJjb25uZWN0LXNyYyAnbm9uZSdcIixcbiAgICBcIm9iamVjdC1zcmMgJ25vbmUnXCIsXG4gICAgXCJmcmFtZS1zcmMgJ25vbmUnXCIsXG4gICAgXCJiYXNlLXVyaSAnbm9uZSdcIixcbiAgICBcImZvcm0tYWN0aW9uICdub25lJ1wiLFxuICBdXG4gIHJldHVybiBkaXJlY3RpdmVzLmpvaW4oJzsgJylcbn1cbiIsImltcG9ydCB7IHJlc29sdmUgfSBmcm9tICdub2RlOnBhdGgnXG5pbXBvcnQgdGFpbHdpbmRjc3MgZnJvbSAnQHRhaWx3aW5kY3NzL3ZpdGUnXG5pbXBvcnQgcmVhY3QgZnJvbSAnQHZpdGVqcy9wbHVnaW4tcmVhY3QnXG5pbXBvcnQgeyBkZWZpbmVDb25maWcgfSBmcm9tICdlbGVjdHJvbi12aXRlJ1xuaW1wb3J0IHR5cGUgeyBQbHVnaW4gfSBmcm9tICd2aXRlJ1xuaW1wb3J0IHsgY29udGVudFNlY3VyaXR5UG9saWN5IH0gZnJvbSAnLi9zcmMvc2hhcmVkL2NzcCdcblxuY29uc3Qgc2hhcmVkID0gcmVzb2x2ZShpbXBvcnQubWV0YS5kaXJuYW1lLCAnc3JjL3NoYXJlZCcpXG5cbmNvbnN0IGNzcDogUGx1Z2luID0ge1xuICBuYW1lOiAna290aG9uLWNzcCcsXG4gIHRyYW5zZm9ybUluZGV4SHRtbDogKF9odG1sLCBjb250ZXh0KSA9PiBbXG4gICAge1xuICAgICAgdGFnOiAnbWV0YScsXG4gICAgICBhdHRyczoge1xuICAgICAgICAnaHR0cC1lcXVpdic6ICdDb250ZW50LVNlY3VyaXR5LVBvbGljeScsXG4gICAgICAgIGNvbnRlbnQ6IGNvbnRlbnRTZWN1cml0eVBvbGljeShjb250ZXh0LnNlcnZlciAhPT0gdW5kZWZpbmVkKSxcbiAgICAgIH0sXG4gICAgICBpbmplY3RUbzogJ2hlYWQtcHJlcGVuZCcsXG4gICAgfSxcbiAgXSxcbn1cblxuZXhwb3J0IGRlZmF1bHQgZGVmaW5lQ29uZmlnKHtcbiAgbWFpbjoge1xuICAgIHJlc29sdmU6IHsgYWxpYXM6IHsgJ0BzaGFyZWQnOiBzaGFyZWQgfSB9LFxuICB9LFxuICBwcmVsb2FkOiB7XG4gICAgcmVzb2x2ZTogeyBhbGlhczogeyAnQHNoYXJlZCc6IHNoYXJlZCB9IH0sXG4gICAgYnVpbGQ6IHtcbiAgICAgIC8vIEEgc2FuZGJveGVkIHByZWxvYWQgbXVzdCBiZSBDb21tb25KUyBhbmQgY2Fubm90IHJlcXVpcmUgcGFja2FnZXMsIHNvIGJ1bmRsZSB0aGVtLlxuICAgICAgZXh0ZXJuYWxpemVEZXBzOiBmYWxzZSxcbiAgICAgIHJvbGx1cE9wdGlvbnM6IHsgb3V0cHV0OiB7IGZvcm1hdDogJ2NqcycsIGVudHJ5RmlsZU5hbWVzOiAnW25hbWVdLmNqcycgfSB9LFxuICAgIH0sXG4gIH0sXG4gIHJlbmRlcmVyOiB7XG4gICAgcmVzb2x2ZToge1xuICAgICAgYWxpYXM6IHsgJ0AnOiByZXNvbHZlKGltcG9ydC5tZXRhLmRpcm5hbWUsICdzcmMvcmVuZGVyZXInKSwgJ0BzaGFyZWQnOiBzaGFyZWQgfSxcbiAgICB9LFxuICAgIHBsdWdpbnM6IFtyZWFjdCgpLCB0YWlsd2luZGNzcygpLCBjc3BdLFxuICAgIC8vIElubGluZWQgYXNzZXRzIGJlY29tZSBkYXRhOiBVUkxzLCB3aGljaCB0aGUgQ1NQIGJsb2NrcyBmb3IgZm9udHMuXG4gICAgYnVpbGQ6IHtcbiAgICAgIGFzc2V0c0lubGluZUxpbWl0OiAwLFxuICAgICAgcm9sbHVwT3B0aW9uczoge1xuICAgICAgICBpbnB1dDoge1xuICAgICAgICAgIGluZGV4OiByZXNvbHZlKGltcG9ydC5tZXRhLmRpcm5hbWUsICdzcmMvcmVuZGVyZXIvaW5kZXguaHRtbCcpLFxuICAgICAgICAgIG92ZXJsYXk6IHJlc29sdmUoaW1wb3J0Lm1ldGEuZGlybmFtZSwgJ3NyYy9yZW5kZXJlci9vdmVybGF5Lmh0bWwnKSxcbiAgICAgICAgICBlZGl0OiByZXNvbHZlKGltcG9ydC5tZXRhLmRpcm5hbWUsICdzcmMvcmVuZGVyZXIvZWRpdC5odG1sJyksXG4gICAgICAgIH0sXG4gICAgICB9LFxuICAgIH0sXG4gIH0sXG59KVxuIl0sIm1hcHBpbmdzIjoiOzs7Ozs7QUFJQSxTQUFnQixzQkFBc0IsYUFBOEI7Q0FDbEUsTUFBTSxTQUFTLGNBQWMscUJBQXFCO0NBYWxELE9BQU87RUFYTDtFQUNBLG9CQUFvQjtFQUNwQixtQkFBbUI7RUFDbkI7RUFDQTtFQUNBLGNBQWMsd0NBQXdDO0VBQ3REO0VBQ0E7RUFDQTtFQUNBO0NBRWMsQ0FBQyxDQUFDLEtBQUssSUFBSTtBQUM3Qjs7QUNaQSxNQUFNLFNBQVMsUUFBUSxZQUFZLFNBQVMsWUFBWTtBQWdCeEQsSUFBQSwrQkFBZSxhQUFhO0NBQzFCLE1BQU0sRUFDSixTQUFTLEVBQUUsT0FBTyxFQUFFLFdBQVcsT0FBTyxFQUFFLEVBQzFDO0NBQ0EsU0FBUztFQUNQLFNBQVMsRUFBRSxPQUFPLEVBQUUsV0FBVyxPQUFPLEVBQUU7RUFDeEMsT0FBTztHQUVMLGlCQUFpQjtHQUNqQixlQUFlLEVBQUUsUUFBUTtJQUFFLFFBQVE7SUFBTyxnQkFBZ0I7R0FBYSxFQUFFO0VBQzNFO0NBQ0Y7Q0FDQSxVQUFVO0VBQ1IsU0FBUyxFQUNQLE9BQU87R0FBRSxLQUFLLFFBQVEsWUFBWSxTQUFTLGNBQWM7R0FBRyxXQUFXO0VBQU8sRUFDaEY7RUFDQSxTQUFTO0dBQUMsTUFBTTtHQUFHLFlBQVk7R0FBRztJQTdCcEMsTUFBTTtJQUNOLHFCQUFxQixPQUFPLFlBQVksQ0FDdEM7S0FDRSxLQUFLO0tBQ0wsT0FBTztNQUNMLGNBQWM7TUFDZCxTQUFTLHNCQUFzQixRQUFRLFdBQVcsS0FBQSxDQUFTO0tBQzdEO0tBQ0EsVUFBVTtJQUNaLENBQ0Y7R0FtQm9DO0VBQUc7RUFFckMsT0FBTztHQUNMLG1CQUFtQjtHQUNuQixlQUFlLEVBQ2IsT0FBTztJQUNMLE9BQU8sUUFBUSxZQUFZLFNBQVMseUJBQXlCO0lBQzdELFNBQVMsUUFBUSxZQUFZLFNBQVMsMkJBQTJCO0lBQ2pFLE1BQU0sUUFBUSxZQUFZLFNBQVMsd0JBQXdCO0dBQzdELEVBQ0Y7RUFDRjtDQUNGO0FBQ0YsQ0FBQyJ9