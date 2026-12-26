# Originality rules and audit

Not legal advice. Rules of play are generally free to use; names, art, sound, text, level layouts and the overall look of a known game are not.

## Rules for every Original
1. **Name:** never use a known game's name, series name or a close variant in the title, slug, tags, description or SEO text. Words that owners are known to defend as marks ("Candy", "Saga", "Tetris", "Uno", "Pac-Man", "Pikachu"…) stay out, also as search keywords.
2. **Look:** do not combine the same pieces, colours, board size and effects as the known game. Change the theme and at least the pieces, the palette and the board. *Tetris Holding v. Xio Interactive* (D.N.J. 2012) is the warning: a clone with new code still lost, because it copied the look of pieces, field and landing shadow.
3. **Art and sound:** drawn in code or made for this project. Imported fonts, models, pictures or tunes need a licence that allows commercial use, noted in the game folder. Tunes: only our own or public domain.
4. **Characters, places, story:** our own. No characters, maps, item names or music of an existing game, film or comic, not even "inspired" look-alikes. This matters most for the coming role-playing games: legends and history are free, another studio's version of them is not.
5. **Something of our own in the rules:** each game adds at least one idea the known game lacks.
6. **Text:** write it new, in both languages.
7. **Levels:** made by our generators or by hand here, never copied.

`games/originals/test/originality.test.mjs` checks rule 1 for game texts. The other rules are part of the review of each game.

## Rules for imported games
Check the licence in the README **and** in the header of each source file, and the source of pictures, fonts and sound. Read the tags of audio files. "NC" (non-commercial) licences are refused because the site plans to show ads. In doubt: set `held`.

## Audit of 2026-12-25 (101 games)
| Game | Finding | Action |
|---|---|---|
| Block Drop | same seven pieces, 10×20 well and landing shadow as a well-known game | own shapes (1 to 5 gems), 9×17 well, light beam, new scoring and texts |
| Hue Clash | colours and card look close to a known card game | new colours, dark edge, wild +3; held (card game) |
| Burrow Maze | chasers in the four colours of a known maze game | natural fox colours |
| Pulse Cube | cube close to a known runner's hero | coral cube with a pulse line |
| Four Drop | red and yellow discs in a blue frame, brand phrase in texts | orange and teal discs in wood, new wording |
| Fleet Strike, Sky Hopper, Pixel Logic | brand names as tags | tags removed |
| Picture Words | Vietnamese title used a known game's name | "Bắt Chữ – Nhìn hình đoán chữ" |
| HexGL | nine JS files say CC BY-NC 3.0, README says MIT; sounds are CC-BY without credit | held until the author confirms |
| Star Battle | source of the artwork not stated | held |
| Tower Builder | music tagged "Caketown", Matthew Pablo, not credited | replaced with our own tune (1.0.1) |

No problem found in the other games' names, texts and code headers. Art was reviewed by eye, which cannot prove that nothing similar exists.

## Card games
Decree 147/2024/NĐ-CP does not license games that use pictures of playing cards (Article 43 for G1 games, Article 52 for G2 to G4). The owner decided on 2026-12-25 to add no card games and to hide the six existing ones: Tien Len, Rune Solitaire, Free Cells, Spider Web, Pyramid 13, Hue Clash.
