// BO는 검색에 노출되지 않아야 한다. 모든 응답(HTML·리다이렉트·정적 파일)에
// X-Robots-Tag를 싣고, HTML에는 같은 뜻의 robots 메타도 넣는다.
//
// robots.txt로 크롤링 자체를 막지는 않는다(Disallow). 막으면 크롤러가 noindex를 읽지 못해
// 외부 링크만으로 URL이 검색 결과에 남을 수 있다.
export const NO_INDEX_HEADER = "X-Robots-Tag";
export const NO_INDEX_VALUE = "noindex, nofollow, noarchive, nosnippet, noimageindex";
