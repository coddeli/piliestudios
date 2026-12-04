import { blockSection } from "../contentBlocks.js";

const section = (id, number, title, body) => ({
  id, number, title, body, plainText: body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " "),
});

export default {
  id: "unit-1",
  number: "Unidad 1",
  title: "Organizaciones y ambiente",
  description: "La organización como sistema abierto: sus elementos, fines, entorno, cultura y responsabilidad.",
  sections: [
    section("u1-1-1", "1.1", "Concepto de organización", `
      <div class="definition"><strong>Robbins y Coulter (2018):</strong> agrupación deliberada de personas para lograr un propósito específico.</div>
      <p><strong>De Zuani (2016):</strong> institución social, subsistema del sistema social, cuyos miembros desarrollan tareas en forma consciente y coordinada mediante una estructura. Está influida por el medio y la influencia es recíproca.</p>
      <p><strong>Mochón, Mochón y Sáez (2014):</strong> la organización debe ser eficaz y subsistir, para lo cual se adapta al ambiente con el que interactúa.</p>
      <h3>Elementos de la organización</h3>
      <div class="table-wrap"><table><thead><tr><th>Elemento</th><th>Qué es</th><th>Detalle</th></tr></thead><tbody>
      <tr><th>Capital humano</th><td>Personas que se relacionan con la organización.</td><td>Socios (invirtieron; buscan eficiencia y rentabilidad), gerentes (planifican, organizan, dirigen y controlan; los motivan salario, poder y continuidad) y empleados (aportan trabajo y conocimiento; su productividad depende de su motivación).</td></tr>
      <tr><th>Patrimonio</th><td>Bienes, derechos y obligaciones.</td><td>Materiales (máquinas, edificios), inmateriales (marcas, patentes, software, know how, imagen) y recursos financieros.</td></tr>
      <tr><th>Estructura</th><td>Cómo se combinan capital humano y patrimonio.</td><td>Busca máximo beneficio y eficiencia productiva.</td></tr>
      <tr><th>Entorno</th><td>Ambiente externo con el que interactúa.</td><td>Todos los factores ajenos a la organización.</td></tr>
      </tbody></table></div>
      <p>Los elementos son fuente de <strong>habilidades distintivas</strong> (Hill y Jones): fortalezas que los competidores no pueden igualar y que dan ventaja competitiva.</p>
      <h3>Elementos en la era digital</h3>
      <ul><li><strong>Personas:</strong> talento humano + IA, asistentes virtuales y RPA.</li><li><strong>Recursos:</strong> activos intangibles; la data es el activo crítico.</li><li><strong>Estructura:</strong> ágil, de red y basada en plataformas (nube, APIs).</li><li><strong>Ambiente:</strong> ecosistema digital global, VUCA/BANI.</li></ul>
      <p>Las organizaciones son ecosistemas sociotécnicos basados en datos. La <strong>transformación digital</strong> es un proceso continuo que integra tecnología digital avanzada en todas las áreas. Hill y Jones clasifican los recursos y capacidades y aplican la matriz VRIO.</p>
      <h3>Organizaciones exponenciales (ExO)</h3>
      <p>Estadio más avanzado de agilidad: las tradicionales crecen en forma lineal; las ExO, de forma exponencial, apoyadas en tecnología y estructuras flexibles.</p>
      <ul><li><strong>Escalabilidad:</strong> crecer en impacto sin crecer proporcionalmente en estructura física.</li><li><strong>Interfaces:</strong> procesos automatizados y algoritmos que filtran y aceleran la interacción sin supervisión manual.</li><li><strong>Equipos de alto desempeño:</strong> unidades autónomas, no grupos permanentes, con un propósito transformador común.</li></ul>`),
    section("u1-1-2", "1.2", "Niveles de la organización", `
      <div class="table-wrap"><table><thead><tr><th>Nivel</th><th>Enfoque tradicional</th><th>Nuevo enfoque</th></tr></thead><tbody>
      <tr><th>Político / superior (punta)</th><td>Define políticas y planes estratégicos; mantiene la actividad dentro de los límites del entorno.</td><td>Estratégico-algorítmico: BI, analítica predictiva y prescriptiva, gobernanza de datos, ética en IA y plataformas.</td></tr>
      <tr><th>Administrativo / gerencial (medio)</th><td>Decisiones tácticas: asigna recursos, controla y diseña; informa al nivel político.</td><td>Dashboards en tiempo real, gestión ágil (agile/scrum) y supervisión de flujos con RPA.</td></tr>
      <tr><th>Técnico / operativo (base)</th><td>Ejecuta la producción.</td><td>Ejecución aumentada: humanos con bots, IA y sensores IoT.</td></tr>
      </tbody></table></div>
      <h3>Decisiones según Drucker: cuatro características</h3>
      <ul><li><strong>Sentido del futuro:</strong> cuanto más lejos, más estratégica.</li><li><strong>Factores cualitativos:</strong> valores, conducta y políticas son de orden superior.</li><li><strong>Recurrencia:</strong> las recurrentes son operativas.</li><li><strong>Influencia:</strong> cuantas más áreas afecta, más arriba en la pirámide.</li></ul>
      <p>Hoy los niveles forman una red colaborativa: conviven la jerarquía clásica (estable) y una red ágil (orgánica, para velocidad e innovación). No se elige una: se busca que funcionen juntas.</p>
      <h3>Fines y jerarquía de fines (De Zuani)</h3>
      <p><strong>Fin:</strong> estado de cosas deseado que la organización intenta alcanzar; guía de actividad, fuente de legitimidad, patrón para apreciar el éxito y regla de medida.</p>
      <ul><li><strong>Fines principales e intermedios:</strong> el principal es amplio y lejano; los intermedios, más cortos, acercan a él (cadena de medios a fines).</li><li><strong>Misión y visión:</strong> la visión envuelve a la misión, que es el punto de partida.</li><li><strong>Objetivos y metas:</strong> el objetivo es la intención general; la meta, su especificación.</li></ul>
      <div class="table-wrap"><table><thead><tr><th></th><th>Misión</th><th>Visión</th></tr></thead><tbody>
      <tr><th>Responde</th><td>Quiénes somos y dónde estamos; qué hace la organización.</td><td>Hacia dónde vamos; futuro deseado.</td></tr>
      <tr><th>Debe</th><td>Identificar productos o servicios, necesidades que satisface, grupos de clientes, enfoque e identidad propia.</td><td>Ser distintiva y específica; se considera una «misión a futuro».</td></tr>
      <tr><th>Observación</th><td>No debe figurar la palabra «cliente», sino su descripción.</td><td>Una frase elegante sin enfoque de producto/mercado/cliente/tecnología se queda corta.</td></tr>
      </tbody></table></div>
      <h3>Misión, visión y valores (MVV) frente a propósito</h3>
      <ol><li><strong>Sustitución:</strong> el propósito reemplaza a la MVV, porque ninguna responde «por qué existimos» más allá del dinero.</li><li><strong>Integración:</strong> el propósito es la cúspide: propósito (por qué existimos), misión (qué hacemos y para quién), visión (hacia dónde vamos), valores (cómo nos comportamos).</li><li><strong>Crítica (purpose-washing):</strong> el propósito sin cambiar incentivos y operaciones es hipocresía corporativa; una misión concreta es más honesta.</li></ol>
      <p><strong>Estrategia = puente entre misión y visión.</strong> Objetivos cumplidos → planes cumplidos → estrategias cumplidas → visión.</p>`),
    blockSection({
      id: "u1-1-3",
      number: "1.3",
      title: "Visión sistémica",
      blocks: [
        {
          type: "definition",
          term: "Sistema:",
          text: "conjunto organizado, un todo armónico cuyas partes se ordenan lógicamente hacia un objetivo.",
        },
        {
          type: "table",
          columns: ["Visión", "Componentes"],
          rows: [
            [
              { text: "Estática", header: true },
              { text: "Objetivos, elementos y estructura (cómo están ordenados). Hoy la estructura incorpora tecnología de datos." },
            ],
            [
              { text: "Dinámica", header: true },
              { text: "Ambiente, entradas, plan de acción, salidas y retroalimentación. Hoy se acelera con automatización inteligente de procesos (IPA)." },
            ],
          ],
        },
        { type: "subtitle", text: "Características de los sistemas" },
        {
          type: "list",
          ordered: false,
          items: [
            { term: "Estabilidad (homeostasis):", text: "permanecer en funcionamiento eficaz, en equilibrio." },
            { term: "Adaptabilidad:", text: "evolucionar con el entorno conservando eficiencia." },
            { term: "Eficiencia:", text: "alcanzar el objetivo con economía de medios." },
            { term: "Sinergia:", text: "el sistema rinde más que la suma de sus partes." },
            { term: "Morfogénesis:", text: "característica exclusiva de las organizaciones: modificar sus formas estructurales básicas." },
          ],
        },
        {
          type: "paragraph",
          lead: "Visión jerárquica:",
          text: "todo sistema se compone de subsistemas y forma parte de un metasistema; lo que ocurre en un nivel afecta a los otros.",
        },
      ],
    }),
    section("u1-1-4", "1.4", "Definición de la empresa", `
      <div class="definition"><strong>Empresa (De Zuani):</strong> organización que satisface necesidades con productos y servicios, combinando recursos y sometiéndolos a procesos de transformación. Cobra un precio para reponer recursos y obtener beneficios.</div>
      <h3>Objetivos intermedios</h3>
      <ul><li><strong>Beneficio económico:</strong> ingresos menos costos; sin él por un período prolongado la empresa desaparece.</li><li><strong>Equilibrio financiero:</strong> fondos suficientes (cuantitativo) en el momento oportuno (temporal).</li><li><strong>Eficiencia ecológica:</strong> los bienes escasos son caros y hay que respetar el ambiente.</li><li><strong>Calidad:</strong> requisitos que debe cumplir el producto para ser aceptado y satisfacer expectativas.</li><li><strong>Responsabilidad social:</strong> actuar con mayor moral y social.</li></ul>
      <h3>Clasificación de las empresas</h3>
      <div class="table-wrap"><table><thead><tr><th>Criterio</th><th>Tipos y características</th></tr></thead><tbody>
      <tr><th>Sector</th><td>Primario (extracción), secundario (industrial), terciario (servicios).</td></tr>
      <tr><th>Tamaño</th><td>Grande (más de 250 empleados), mediana (50 a 250), pequeña (menos de 50), micro (menos de 10). Se vincula a PYME y MyPE.</td></tr>
      <tr><th>Capital</th><td>Privada, pública (nacional, provincial, municipal) o mixta.</td></tr>
      <tr><th>Ámbito</th><td>Local, provincial, regional, nacional o internacional (subcategoría: solo comercia, sin invertir fuera de su país de origen).</td></tr>
      <tr><th>Destino de beneficios</th><td>Con ánimo de lucro (excedentes a propietarios) o sin ánimo de lucro (se reinvierten).</td></tr>
      <tr><th>Forma jurídica</th><td>Unipersonal y colectiva (responsabilidad ilimitada), cooperativa (sin lucro), comanditaria (socios colectivos ilimitados y comanditarios limitados al aporte), SRL (limitada), SA (limitada, acciones abiertas), SAS (constitución electrónica en horas con capital mínimo) y S.A. o S.R.L. que además generan impacto social y ambiental positivo.</td></tr>
      </tbody></table></div>
      <p><strong>Áreas clave:</strong> administración, producción y ventas. El dueño es Director General (administración). Las comerciales reemplazan producción por compras; las de servicios, por operaciones. El organigrama refleja unidades, no personas.</p>`),
    section("u1-1-5", "1.5", "Ambiente: concepto y tipos", `
      <div class="definition"><strong>Ambiente (Mochón et al., 2014):</strong> factores ajenos que la organización no controla pero que condicionan su actuación y decisiones. Puede ser atractivo u hostil (oportunidades o amenazas).</div>
      <p>El análisis busca identificar oportunidades y amenazas en tres ambientes:</p>
      <ul><li><strong>Inmediato o de la industria:</strong> estructura competitiva, rivales, desarrollo industrial y efecto de la globalización.</li><li><strong>Nacional:</strong> si el contexto del país facilita competir globalmente (clave en comercio internacional).</li><li><strong>Macroentorno:</strong> siete factores: demográficos; valores y estilos de vida; legales, políticos y regulatorios; ecológicos; tecnológicos; condiciones económicas; fuerzas globales.</li></ul>
      <h3>Entorno VUCA / VICA</h3>
      <div class="table-wrap"><table><thead><tr><th>Letra / concepto</th><th>Qué es</th><th>Desafío gerencial</th></tr></thead><tbody>
      <tr><th>V — Volatilidad</th><td>Cambios rápidos y de gran magnitud, sin patrón previo.</td><td>Flexibilidad para reconfigurar el trabajo en tiempo récord.</td></tr>
      <tr><th>I — Incertidumbre</th><td>Se conocen las variables pero no se sabe qué pasará.</td><td>Ciclos cortos (OKRs) y decidir con información incompleta.</td></tr>
      <tr><th>C — Complejidad</th><td>Muchos factores interconectados; causa-efecto no lineal.</td><td>El mando medio pasa a facilitador de equipos multidisciplinarios.</td></tr>
      <tr><th>A — Ambigüedad</th><td>Información abierta a lecturas contrapuestas.</td><td>Tolerar el error experimental y decidir con criterio ético y estratégico.</td></tr>
      </tbody></table></div>`),
    section("u1-1-6", "1.6", "Modelos de análisis del entorno", `
      <div class="table-wrap"><table><thead><tr><th>Ámbito</th><th>Herramienta</th></tr></thead><tbody><tr><th>Externo (macroentorno)</th><td>PESTEL</td></tr><tr><th>Interno (recursos y capacidades)</th><td>Cadena de Valor de Porter y 7S de McKinsey</td></tr><tr><th>Integrador</th><td>Análisis y matriz FODA</td></tr></tbody></table></div>
      <h3>PESTEL</h3><p>Desglosa el macroentorno en factores no controlables: <strong>Políticos</strong> (estabilidad, regulaciones), <strong>Económicos</strong> (ciclo, inflación, tasas, tipo de cambio, empleo), <strong>Sociales</strong> (demografía, valores, consumo), <strong>Tecnológicos</strong> (innovación, automatización, madurez digital y ciberseguridad), <strong>Ecológicos</strong> (sustentabilidad, cambio climático) y <strong>Legales</strong> (leyes laborales y de comercio internacional).</p>
      <h3>7S de McKinsey</h3><p>Evalúa la coherencia interna antes de un cambio. Ningún factor actúa aislado.</p>
      <div class="table-wrap"><table><thead><tr><th>Elementos duros (tangibles)</th><th>Elementos blandos (intangibles)</th></tr></thead><tbody><tr><td><strong>Estrategia:</strong> plan a largo plazo.<br><strong>Estructura:</strong> división del trabajo y jerarquías.<br><strong>Sistemas:</strong> flujos de información, procesos y herramientas (BSC, OKRs, ERPs).</td><td><strong>Estilo:</strong> liderazgo.<br><strong>Personal:</strong> talento y diversidad.<br><strong>Habilidades:</strong> competencias distintivas.<br><strong>Valores compartidos:</strong> núcleo central (visión, ética, cultura).</td></tr></tbody></table></div>
      <h3>Cadena de valor (Porter)</h3><p>Desglosa la empresa en actividades para ver dónde se genera el margen y de dónde viene la ventaja (liderazgo en costos o diferenciación).</p><ul><li><strong>Primarias:</strong> creación física, marketing, distribución y servicio posventa.</li><li><strong>De apoyo:</strong> logística de insumos, I+D, recursos humanos e infraestructura de la firma.</li><li><strong>Hoy:</strong> evoluciona a una «red de valor» guiada por analítica de datos e IoT.</li></ul>
      <h3>FODA</h3><p>Puente entre lo interno (Fortalezas, Debilidades) y lo externo (Oportunidades, Amenazas). Estrategias combinadas (Koontz):</p>
      <div class="table-wrap"><table><thead><tr><th>Estrategia</th><th>Nombre</th><th>Qué hace</th></tr></thead><tbody><tr><th>FO</th><td>Ofensiva / MAXMAX</td><td>Usa fortalezas para capitalizar oportunidades (posición ideal).</td></tr><tr><th>DO</th><td>Adaptativa / MINIMAX</td><td>Minimiza debilidades para aprovechar oportunidades.</td></tr><tr><th>FA</th><td>Defensiva / MAXIMIN</td><td>Usa fortalezas para neutralizar amenazas.</td></tr><tr><th>DA</th><td>Supervivencia / MINIMIN</td><td>Minimiza debilidades y se defiende (alianzas, reestructuración, liquidación).</td></tr></tbody></table></div>`),
    section("u1-1-7", "1.7", "Cultura organizacional", `
      <div class="definition"><strong>Hill y Jones:</strong> conjunto de valores, normas y estándares compartidos que controlan cómo los empleados trabajan e interactúan. Se infiere de lo que las personas dicen, hacen y piensan; es estable y fija reglas implícitas.</div>
      <p><strong>Weihrich, Cannice y Koontz (2022):</strong> modelo general de comportamiento: creencias y valores compartidos.</p>
      <p><strong>Jones (2008):</strong> sistema de valores y normas que controla las interacciones internas y con clientes y proveedores. La forman las personas, la ética, los derechos laborales y el tipo de estructura.</p>
      <div class="table-wrap"><table><thead><tr><th></th><th>Cultura fuerte</th><th>Cultura débil</th></tr></thead><tbody><tr><th>Valores</th><td>Parte del ADN; los ejecutivos «hacen lo que dicen».</td><td>Decorativos o cosméticos; frases bonitas sin efecto real.</td></tr><tr><th>Efecto</th><td>Pertenencia, lealtad, compromiso y planeación cooperativa.</td><td>Ambigüedad, falta de alineación, disputas políticas, rotación directiva y resistencia al cambio.</td></tr><tr><th>Ejemplo</th><td>Coca-Cola</td><td>PepsiCo</td></tr></tbody></table></div>
      <p>El trabajo a distancia exige rituales virtuales, canales asincrónicos claros y seguridad psicológica.</p>`),
    section("u1-1-8", "1.8", "Valores, ética y responsabilidad social", `
      <ul><li><strong>Identidad organizacional:</strong> el «quiénes somos»: misión, visión y valores.</li><li><strong>Valores:</strong> principios que fijan cómo se conducen administradores y empleados (Hill y Jones); convicciones sobre el «deber ser» (De Zuani, Mochón).</li><li><strong>Cultura y valores:</strong> el «cómo somos y qué nos importa»: los valores son el núcleo; la cultura, el sistema viviente de hábitos.</li></ul>
      <h3>Ética empresarial</h3><p>Brújula que aplica principios morales a decisiones concretas (salarios, calidad, cumplimiento fiscal, trato a clientes). Ventajas: más motivación, cohesión y diferenciación, mejor reputación, y prevención de corrupción y conflictos de interés.</p>
      <p><strong>Dos pilares (Ruiz Otero et al., 2013):</strong> 1) definir y aceptar valores y criterios hacia los stakeholders; 2) crear herramientas prácticas: códigos de ética, comités, formación, canales de denuncia y auditorías éticas.</p>
      <h3>Responsabilidad social empresaria (RSE)</h3><p>Impacto y compensación hacia afuera: devolver a la sociedad y al ambiente lo que se usa. Nace de estar inserta en un ambiente del que extrae recursos y de la relación con los stakeholders (empleados, clientes, proveedores, accionistas, sindicatos, comunidad, gobiernos, competidores y medios). CEADS: compromiso de contribuir al desarrollo sostenible con participación de los grupos de interés.</p>
      <h3>En la era digital</h3><ul><li><strong>ESG:</strong> Environmental (huella de carbono, economía circular), Social (derechos humanos, diversidad), Governance (transparencia fiscal, ciberseguridad, cumplimiento).</li><li><strong>Ética algorítmica:</strong> evitar sesgos en selección de personal o calificación crediticia; privacidad y desconexión digital.</li><li><strong>Administrador como curador de criterio ético:</strong> traduce los datos fríos y protege la dignidad frente a la deshumanización.</li></ul>`),
  ],
};
