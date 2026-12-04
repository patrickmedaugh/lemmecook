// Vite `?url` imports: the bundler emits the file into the build and gives its URL.
declare module '*?url' {
  const url: string;
  export default url;
}
