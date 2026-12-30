# word-table.bin

Our own search uses this table to see that "surgery" and "hospital" are near each other. It runs on our server, and no word of a family leaves it.

It is `potion-base-2M` by Minish ([model](https://huggingface.co/minishlab/potion-base-2M), revision 389b9f64be5aa4ae7a6bc6fe95ef20ce485ae5da), a small open model made from `BAAI/bge-base-en-v1.5`. We changed only the format: one byte per number, 2.3 MB. `npx tsx scripts/word-table.ts` makes it again. It is not trained on anything from Sign-Speak or from us.

SHA-256: 72752ebfcdd92bfc38cd51499b8bd06983ea7ede8d48a23b4831dfba8b76c94c

MIT License

Copyright (c) 2024 Thomas van Dongen

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
