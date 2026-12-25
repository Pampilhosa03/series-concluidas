# Séries concluídas

Página com as séries de televisão que já acabaram, das mais recentes para as mais antigas: https://pampilhosa03.github.io/series-concluidas/

- A lista vem do [Is My Show Cancelled](https://www.ismyshowcancelled.com/shows/concluded/) e é verificada várias vezes por hora.
- As notas vêm dos [ficheiros públicos do IMDb](https://developer.imdb.com/non-commercial-datasets/), os episódios, os resumos e as capas do [TVmaze](https://www.tvmaze.com) (CC BY-SA) e as percentagens do [Rotten Tomatoes](https://www.rottentomatoes.com). O Metascore vem do [Metacritic](https://www.metacritic.com). As notas das séries recentes são renovadas todos os dias e as das antigas aos poucos.
- As atualizações são lançadas mais ou menos de 5 em 5 minutos pelo workflow "Relógio", sem depender de nenhum computador.
- Quando há séries novas, é criado um aviso em [Issues](https://github.com/Pampilhosa03/series-concluidas/issues).
- Os filmes (`pagina/filmes.html`) vêm do [TMDB](https://www.themoviedb.org) e do [JustWatch](https://www.justwatch.com), com a primeira data de saída em digital em qualquer país. Precisam da chave `TMDB_TOKEN` nos segredos do repositório.
- As séries na última temporada vêm do calendário de estreias do mesmo site e da [Wikipédia](https://en.wikipedia.org).
- Os resumos das séries novas são traduzidos no próprio GitHub pelo [Bergamot](https://github.com/browsermt/bergamot-translator).

Para atualizar à mão: `node atualizar-pagina.js`
