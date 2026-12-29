# Oreo’s Bakery

A 3D, anime-inspired browser game based on the handwritten *Oreo’s Bakery* design. Play as Oreo, a white cat with small black spots and a black tip on her left ear. Discover Purrfect Baking, teach Cookie to bake, sell pastries, and repair the bakery.

[Play Oreo’s Bakery](https://amberroseio.github.io/oreos-bakery/)

- On phones and tablets, drag the left thumbstick to move and tap Hop on the right. A separate action appears when you reach a station. Use the top buttons for the Notebook, sound and pause.
- On a keyboard, move with WASD or the arrows, hop with Space, and press E to use a nearby station.
- The camera follows close behind Oreo. Drag the scene to look around. Tap the ground to walk there, or open Places to go straight to a station.
- Use the bakery doorway to step out to Sakura Village. Cross the bridge, visit the tea house, and explore the natural stone onsen and hillside temple. The village map also lets you navigate to each landmark.
- Move the bowl to catch recipe ingredients and dodge the extras. Whisk in smooth circles or tap Whisk steadily. Start the oven and pull the tray when the rising thermometer reaches the recipe mark.
- Sell batches at the counter. Restore the bakery by fitting stained-glass panes, reconnecting heat pipes, and balancing the hanging sign.
- Progress is saved in the browser. Toggle baking sound effects in the Notebook.
- Open Story scenes in the Notebook to replay unlocked scenes with Cookie and Oreo.

Run locally from this folder with `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost:8000](http://127.0.0.1:8000). The game uses the same locally bundled Three.js engine as The Great Divide and Lila & Tiger and adapts Lila & Tiger’s newer articulated cat rig and motion clips with an Oreo-specific coat and anime shading. WebGL 2 is required. The Three.js license is included in `vendor`.

## Character and scenery

The reauthored Oreo model in `models/` was built from the Lila & Tiger creature pipeline with Oreo’s coat, markings and face colors. `oreo-rig.js` plays its distance-driven gait and hop clips with a soft contact shadow. Sakura Village uses layered spring canopies, painted blossom sprays and framed Japanese storefronts.

## Village layout

[village.js](village.js) holds the landmark coordinates, walkable ground, bridge elevation, and reusable scenery builders for the village.

## Cover illustration

[Cover artwork](cover.jpg) was made with the built-in image generation tool.

> Landscape 3:2 anime storybook game cover illustration with expressive hand-painted cel shading, delicate ink lines and warm pastel palette. Inside a cozy small bakery at sunrise, a white domestic cat named Oreo with a few small black spots on her back and a black tip on her anatomical left ear is the star in the foreground, her paw on a wooden spoon above a mixing bowl and magical golden flour sparkles. Her owner Cookie, a cheerful girl with pink hair and blue eyes wearing a blue pair of pajamas with piping, smiles at her from beside the counter. Strawberry layer cake, pan of pastries, sunflower light through bakery windows. Keep both characters expressive and anatomically coherent. Frame them close in the middle of the image to survive modest cropping. Original anime character designs, finished key art, no lettering, no text, no watermark.

## Story illustrations

[Before opening](story-opening.jpg) and [opening day](story-opening-day.jpg) were made with the built-in image generation tool using the cover as the character reference. The cover is also used in the Purrfect Baking scene.

> Original Japanese anime visual novel cutscene art, landscape 3:2. Use the attached Oreo’s Bakery cover only as the character-design reference. Cookie is the same pink-haired, blue-eyed girl with cream hair bow, wearing her blue piped pajamas. Oreo is her small white quadruped cat with a few small black spots, golden eyes and a black tip on the anatomical left ear. Draw a new composition at dawn in a modest Japanese neighborhood bakery. Cookie kneels next to Oreo with the handwritten recipe booklet closed in her hands, looking quietly worried but hopeful. Behind them a cracked wooden lattice window, blush plaster walls with timber trim, a muted rose noren and an empty glass pastry display. Cherry blossoms beyond the window. Expressive eyes, elegant clean anime linework, warm cel shading and hand-painted backgrounds. Characters at center in a medium shot. No writing, labels, subtitles, game interface, or watermark.

> Original Japanese anime visual novel ending illustration, landscape 3:2. Use the attached Oreo’s Bakery cover only as the character-design reference. The same pink-haired blue-eyed Cookie wears blue piped pajamas and a cream hair bow. Oreo is her small white quadruped cat with a few black spots, warm gold eyes and the black tip of her anatomical left ear. Show the reopened Japanese village bakery from inside at late afternoon. Cookie smiles proudly behind an inviting glass case of original strawberry cakes, butter cookies and cinnamon buns. Oreo has both front paws on the wooden sill in the foreground with a proud little expression. Show warm lanterns, a rose noren and sunlight through the now repaired colorful window, with spring petals outside. Bright expressive cel-shaded faces, clean ink lines, warm jewel-like dessert colors, hand-painted cozy background. Medium shot, character faces safely within frame. No letters, subtitles, UI or watermark.

## Baking minigame illustrations

The baking minigames use an illustrated countertop and mixing bowl. The recipe strip tracks ingredients, whisking and baking.

[Kitchen counter](kitchen-counter.jpg) and [batter bowl](batter-bowl.png) were made with the built-in image generation tool. The counter used the cover as a character reference.

> Create original landscape 3:2 Japanese anime game background for a playable baking minigame, hand-drawn clean ink linework and attentive hand-painted rendering of real pastry ingredients. Use attached Oreo’s Bakery cover as the character design reference only. In a cozy Japanese village bakery, Cookie, the same pink-haired blue-eyed girl with cream hair bow and her blue pajamas, wears a rose-pink apron over them and puts down a folded recipe card at the far right behind a wooden counter. Oreo, her small white cat with a few black spots, golden eyes and a black tip on her anatomical left ear, peeks up at the far left, smaller than the girl. Sun through a wood lattice window, flour jar and eggs at one edge, strawberry slices and a folded fabric cloth at the other edge, mint and sugar-pink ceramic bowls on the shelves. Composition carefully designed so the central 52% width and foreground has an open warm light wooden tabletop with minimal texture and no objects, reserved for moving UI game pieces. Medium kitchen counter height as if the player leaned close, warm golden sunlight, strawberry and mint accents, cozy tactile anime cooking atmosphere. No typography, interface, frames, captions, marks, logos, or watermark.

> Single game sprite, isolated with a genuinely transparent background. Exact overhead orthographic view straight down into one round rose-pink ceramic baking bowl full of pale golden cookie batter. Original Japanese anime cooking game art, carefully hand-painted and cel shaded, cream glazed inner rim and a subdued dark rose outer rim, smooth buttery batter with just a few gentle broad swirls. Circle centered at exactly the middle of a square canvas, approximately 84% of the square width. Precise symmetrical circle silhouette, no cast shadow outside the bowl, no borders around image, no utensils, no hands, no text, no glow or props. Texture and color beneath an interactive digital whisk, with a low-detail center so the player can read motion.

The opening story appears automatically. Continue to explore the 3D bakery. The Notebook lets you replay illustrated scenes.

The 3D environment uses Three.js standard materials. The two 1024-square texture atlases in `textures/` use the Lila & Tiger `art/matter.mjs` procedural generator with tile size 256. Normal slopes are in matter_n, tone and roughness in matter_c. The second UV set keeps relief independent of illustrations and painted details. Character shading remains separate.
