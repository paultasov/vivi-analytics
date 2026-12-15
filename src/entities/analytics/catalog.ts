// Справочник из последнего списка пользователя (скриншот).
// Гинекомастия относится к двум направлениям; IDs операций различаются по направлению.
// Интимная пластика доступна как общий тип по прямому указанию пользователя; подтипы не добавлены.
export const surgicalDirections = [
  {
    id: "rhinoplasty",
    name: "Ринопластика",
    operations: [
      { id: "rhinoplasty-primary", name: "Первичная ринопластика" },
      { id: "rhinoplasty-secondary", name: "Вторичная ринопластика" },
    ],
  },
  {
    id: "mammoplasty",
    name: "Маммопластика",
    operations: [
      { id: "mammoplasty-augmentation", name: "Увеличение" },
      { id: "mammoplasty-lift", name: "Подтяжка" },
      { id: "mammoplasty-reduction", name: "Уменьшение" },
      { id: "mammoplasty-lift-with-implants", name: "Подтяжка с имплантами" },
      { id: "mammoplasty-implant-replacement", name: "Замена имплантов" },
      { id: "mammoplasty-gynecomastia", name: "Гинекомастия" },
    ],
  },
  {
    id: "lipo-abdomino-bodylift",
    name: "Липо / абдомино / бодилифт",
    operations: [
      { id: "lipo-liposuction", name: "Липосакция" },
      { id: "lipo-abdominoplasty", name: "Абдоминопластика" },
      { id: "lipo-lower-bodylift", name: "Нижний бодилифт" },
    ],
  },
  {
    id: "face-neck",
    name: "Лицо / шея",
    operations: [
      { id: "face-facelift", name: "Подтяжка лица" },
      { id: "face-temple-lift", name: "Подтяжка висков" },
      { id: "face-brow-lift", name: "Подтяжка бровей" },
      { id: "face-eyelids", name: "Верхние и нижние веки" },
      { id: "face-fox-eyes", name: "Лисьи глаза" },
      { id: "face-ears", name: "Уши" },
    ],
  },
  {
    id: "body",
    name: "Тело",
    operations: [
      { id: "body-brachioplasty", name: "Брахиопластика" },
      { id: "body-femoroplasty", name: "Феморопластика" },
      { id: "body-cruroplasty", name: "Круропластика" },
      { id: "body-buttock-thigh-lift", name: "Подтяжка ягодиц и бёдер" },
      { id: "body-upper-bodylift", name: "Верхний бодилифт" },
      { id: "body-gynecomastia", name: "Гинекомастия" },
    ],
  },
  {
    id: "intimate",
    name: "Интимная пластика",
    operations: [{ id: "intimate-general", name: "Интимная пластика" }],
  },
] as const;
export type DirectionId = (typeof surgicalDirections)[number]["id"];
export const directionName = (id: string) =>
  surgicalDirections.find((d) => d.id === id)?.name ?? "";
export const operationTypes = surgicalDirections.flatMap((direction) =>
  direction.operations.map((operation) => ({
    ...operation,
    directionId: direction.id,
  })),
);
export const operationTypeName = (id: string | null) =>
  operationTypes.find((o) => o.id === id)?.name ?? "";
