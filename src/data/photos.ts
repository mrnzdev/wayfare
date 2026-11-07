// Stock photos from Wikimedia Commons (CC licenses), stored in public/photos/<id>/<n>.jpg
// at 1600px plus an 800px "-sm" variant. Attribution is required: see /creditos.
// Replace with the agency's own photography (R2 / Cloudflare Images) when the backend lands.
export type StockPhoto = {
	src: string;
	thumb: string;
	alt: string;
	credit: {
		title: string;
		artist: string;
		license: string;
		licenseUrl: string;
		page: string;
	};
};

const CREDITS: Record<string, Omit<StockPhoto, "src" | "thumb">[]> = {
	hero: [
		{
			alt: "El faro de Colonia del Sacramento al atardecer",
			credit: {
				title: "Faro de Colonia del Sacramento Al Atardecer.JPG",
				artist: "Huguitoportal",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Faro_de_Colonia_del_Sacramento_Al_Atardecer.JPG",
			},
		},
	],
	colonia: [
		{
			alt: "Casas coloniales de colores en el Barrio Histórico de Colonia",
			credit: {
				title: "Colonia (4458473564).jpg",
				artist:
					"Embajada de los Estados Unidos en Uruguay from Montevideo, Uruguay",
				license: "Public domain",
				licenseUrl: "",
				page: "https://commons.wikimedia.org/wiki/File:Colonia_(4458473564).jpg",
			},
		},
		{
			alt: "Calle de piedra en el Barrio Histórico",
			credit: {
				title: "Colonia Del Sacramento - panoramio (3).jpg",
				artist: "Krzysztof Rudnik",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Colonia_Del_Sacramento_-_panoramio_(3).jpg",
			},
		},
		{
			alt: "Basílica del Santísimo Sacramento entre palmeras",
			credit: {
				title: "Colonia del Sacramento 2016 054.jpg",
				artist: "Photograph by Mike Peel (www.mikepeel.net).",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Colonia_del_Sacramento_2016_054.jpg",
			},
		},
		{
			alt: "Techos del Barrio Histórico frente al Río de la Plata",
			credit: {
				title: "Colonia del Sacramento 2016 045.jpg",
				artist: "Photograph by Mike Peel (www.mikepeel.net).",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Colonia_del_Sacramento_2016_045.jpg",
			},
		},
		{
			alt: "Fachadas coloniales sobre una calle empedrada",
			credit: {
				title: "Colonia del Sacramento, Uruguay (5459664819).jpg",
				artist: "Liam Quinn from Canada",
				license: "CC BY-SA 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
				page: "https://commons.wikimedia.org/wiki/File:Colonia_del_Sacramento,_Uruguay_(5459664819).jpg",
			},
		},
	],
	polonio: [
		{
			alt: "Pueblo y playa de Cabo Polonio vistos desde el faro",
			credit: {
				title: "Cabo Polonio desde el faro.jpg",
				artist: "Pablofor",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Cabo_Polonio_desde_el_faro.jpg",
			},
		},
		{
			alt: "Lobos marinos sobre las rocas de Cabo Polonio",
			credit: {
				title: "Sea-lions-Cabo-Polonio-Tania-Malrechauffe.jpg",
				artist: "Okta30",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Sea-lions-Cabo-Polonio-Tania-Malrechauffe.jpg",
			},
		},
		{
			alt: "Casas dispersas y la bahía de Cabo Polonio",
			credit: {
				title: "Cabo Polonio - 2011 - Niamfrifruli 03.jpg",
				artist: "Niamfrifruli",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Cabo_Polonio_-_2011_-_Niamfrifruli_03.jpg",
			},
		},
		{
			alt: "Faro de Cabo Polonio",
			credit: {
				title: "Cabo Polonio Uruguay - panoramio (3).jpg",
				artist: "Andrés Franchi Ugart…",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Cabo_Polonio_Uruguay_-_panoramio_(3).jpg",
			},
		},
		{
			alt: "Costa rocosa de Cabo Polonio",
			credit: {
				title: "Cabo Polonio - 2011 - Niamfrifruli 01.jpg",
				artist: "Niamfrifruli",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Cabo_Polonio_-_2011_-_Niamfrifruli_01.jpg",
			},
		},
	],
	tannat: [
		{
			alt: "Hileras de vid en un viñedo uruguayo",
			credit: {
				title: "Pulverización de cultivos en Uruguay - 2024.jpg",
				artist: "Ucriesidelplata",
				license: "CC BY 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Pulverizaci%C3%B3n_de_cultivos_en_Uruguay_-_2024.jpg",
			},
		},
		{
			alt: "Viñedo en Las Piedras, Canelones",
			credit: {
				title: "Viñedo-LasPiedrasUY-1.jpg",
				artist: "Ezarate",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Vi%C3%B1edo-LasPiedrasUY-1.jpg",
			},
		},
		{
			alt: "Viñedo en invierno junto a una araucaria",
			credit: {
				title: "Viñedo-LasPiedrasUY-2.jpg",
				artist: "Ezarate",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Vi%C3%B1edo-LasPiedrasUY-2.jpg",
			},
		},
		{
			alt: "Viñedo en Canelón Chico",
			credit: {
				title: "Viñedo de Canelón Chico.JPG",
				artist: "María del Carmen Fourment",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Vi%C3%B1edo_de_Canel%C3%B3n_Chico.JPG",
			},
		},
		{
			alt: "Campo de viñedos en San Jacinto",
			credit: {
				title: "Viñedo Redin y avicola Daniel Pereyra San Jacinto.jpg",
				artist: "Daniel Pereyra Collazo",
				license: "Public domain",
				licenseUrl: "",
				page: "https://commons.wikimedia.org/wiki/File:Vi%C3%B1edo_Redin_y_avicola_Daniel_Pereyra_San_Jacinto.jpg",
			},
		},
	],
	punta: [
		{
			alt: "Península de Punta del Este al atardecer",
			credit: {
				title: "Cityscape Punta del Este - 200131-0255-jikatu.jpg",
				artist: "Jimmy Baikovicius",
				license: "CC BY-SA 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
				page: "https://commons.wikimedia.org/wiki/File:Cityscape_Punta_del_Este_-_200131-0255-jikatu.jpg",
			},
		},
		{
			alt: "Playa Mansa y los edificios de Punta del Este desde el aire",
			credit: {
				title:
					"Punta del Este over Mavic Air 2 201229-0062-jikatu (50775172231).jpg",
				artist: "Jimmy Baikovicius from Montevideo, Uruguay",
				license: "CC BY-SA 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
				page: "https://commons.wikimedia.org/wiki/File:Punta_del_Este_over_Mavic_Air_2_201229-0062-jikatu_(50775172231).jpg",
			},
		},
		{
			alt: "Casapueblo, en Punta Ballena",
			credit: {
				title: "Casapueblo.jpg",
				artist: 'Wagner T. Cassimiro "Aranha"',
				license: "CC BY 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by/2.0",
				page: "https://commons.wikimedia.org/wiki/File:Casapueblo.jpg",
			},
		},
		{
			alt: "Punta del Este de noche desde el agua",
			credit: {
				title: "Punta del Este3.jpg",
				artist: "Alegsa at Spanish Wikipedia",
				license: "CC BY-SA 3.0",
				licenseUrl: "http://creativecommons.org/licenses/by-sa/3.0/",
				page: "https://commons.wikimedia.org/wiki/File:Punta_del_Este3.jpg",
			},
		},
		{
			alt: "Iglesia de la Candelaria en Punta del Este",
			credit: {
				title:
					"Iglesia de Nuestra Sēnora de la Candelaria l, Punta del Este, Uruguay 3.jpg",
				artist: "Boaventuravinicius",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Iglesia_de_Nuestra_S%C4%93nora_de_la_Candelaria_l,_Punta_del_Este,_Uruguay_3.jpg",
			},
		},
	],
	cuervos: [
		{
			alt: "Valle de la Quebrada de los Cuervos",
			credit: {
				title: "Quebrada de los Cuervos URUGUAY - panoramio (1).jpg",
				artist: "Andrés Franchi Ugart…",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Quebrada_de_los_Cuervos_URUGUAY_-_panoramio_(1).jpg",
			},
		},
		{
			alt: "Arroyo Yerbal Chico en el fondo de la quebrada",
			credit: {
				title: "Quebrada de los Cuervos URUGUAY - panoramio (2).jpg",
				artist: "Andrés Franchi Ugart…",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Quebrada_de_los_Cuervos_URUGUAY_-_panoramio_(2).jpg",
			},
		},
		{
			alt: "Cascada entre las rocas de la quebrada",
			credit: {
				title: "Quebrada de los cuervos 4.JPG",
				artist: "FG Roig",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Quebrada_de_los_cuervos_4.JPG",
			},
		},
		{
			alt: "Mirador sobre la Quebrada de los Cuervos",
			credit: {
				title: "Quebrada de los Cuervos Treinta y Tres (19).JPG",
				artist: "Lourdes Berretta",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Quebrada_de_los_Cuervos_Treinta_y_Tres_(19).JPG",
			},
		},
		{
			alt: "Pasarela de madera hacia el mirador",
			credit: {
				title: "Quebrada de los Cuervos URUGUAY - panoramio (4).jpg",
				artist: "Andrés Franchi Ugart…",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Quebrada_de_los_Cuervos_URUGUAY_-_panoramio_(4).jpg",
			},
		},
	],
	mvd: [
		{
			alt: "Montevideo desde la bahía, con el Palacio Salvo",
			credit: {
				title: "Centro y Ciudad Vieja Montevideo.jpg",
				artist: "Jaan-Cornelius K.",
				license: "CC BY-SA 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
				page: "https://commons.wikimedia.org/wiki/File:Centro_y_Ciudad_Vieja_Montevideo.jpg",
			},
		},
		{
			alt: "Mercado del Puerto de Montevideo",
			credit: {
				title: "Mercado del Puerto, Montevideo, Uruguay - panoramio.jpg",
				artist: "rodoluca",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Mercado_del_Puerto,_Montevideo,_Uruguay_-_panoramio.jpg",
			},
		},
		{
			alt: "Fachada del Mercado del Puerto",
			credit: {
				title: "Mercado del puerto Fachada.JPG",
				artist: "Rodrigo Pissano",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Mercado_del_puerto_Fachada.JPG",
			},
		},
		{
			alt: "Peatonal frente al Mercado del Puerto",
			credit: {
				title: "Montevideo Uruguay - panoramio.jpg",
				artist: "Michelle Maria",
				license: "CC BY 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Montevideo_Uruguay_-_panoramio.jpg",
			},
		},
		{
			alt: "Ciudad Vieja de Montevideo desde el aire",
			credit: {
				title: "Ciudad Vieja de Montevideo aéreo.jpg",
				artist: "Fedaro",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Ciudad_Vieja_de_Montevideo_a%C3%A9reo.jpg",
			},
		},
	],
	termas: [
		{
			alt: "Piscinas termales escalonadas en Termas del Arapey",
			credit: {
				title: "Termas del Arapey. Salto. Uruguay. 34.jpg",
				artist: "Alejgon",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Termas_del_Arapey._Salto._Uruguay._34.jpg",
			},
		},
		{
			alt: "Piscina al aire libre en un hotel termal de Salto",
			credit: {
				title: "Hotel Los Naranjos 01.JPG",
				artist: "Fadesga",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Hotel_Los_Naranjos_01.JPG",
			},
		},
		{
			alt: "Laguna y jardines del complejo termal",
			credit: {
				title: "Termas del Arapey. Salto. Uruguay. 24.jpg",
				artist: "Alejgon",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Termas_del_Arapey._Salto._Uruguay._24.jpg",
			},
		},
		{
			alt: "Fuente y jardines en Termas del Arapey",
			credit: {
				title: "Termas del Arapey. Salto. Uruguay. 01.jpg",
				artist: "Alejgon",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Termas_del_Arapey._Salto._Uruguay._01.jpg",
			},
		},
		{
			alt: "Río Arapey junto a las termas",
			credit: {
				title: "Termas del Arapey. Salto. Uruguay. 29.jpg",
				artist: "Alejgon",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Termas_del_Arapey._Salto._Uruguay._29.jpg",
			},
		},
	],
	estancia: [
		{
			alt: "Portón de la estancia San Pedro de Timote",
			credit: {
				title: "San Pedro2.JPG",
				artist: "Irene Pereira Estévez",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:San_Pedro2.JPG",
			},
		},
		{
			alt: "Casco de la Estancia Anchorena",
			credit: {
				title:
					"Parque Anchorena Estancia Residencial Presidencial Colonia Uruguay - panoramio.jpg",
				artist: "Andrés Franchi Ugart…",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Parque_Anchorena_Estancia_Residencial_Presidencial_Colonia_Uruguay_-_panoramio.jpg",
			},
		},
		{
			alt: "Avenida de palmeras hacia una estancia",
			credit: {
				title: "Vista Estancia de Domingo Ordoñana.JPG",
				artist: "Juan Manuel Banchero",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Vista_Estancia_de_Domingo_Ordo%C3%B1ana.JPG",
			},
		},
		{
			alt: "Cabalgata en una estancia de Florida",
			credit: {
				title: "Estancia tourism El Ceibo Florida Uruguay.JPG",
				artist: "Helge Høifødt",
				license: "CC BY-SA 3.0",
				licenseUrl: "http://creativecommons.org/licenses/by-sa/3.0/",
				page: "https://commons.wikimedia.org/wiki/File:Estancia_tourism_El_Ceibo_Florida_Uruguay.JPG",
			},
		},
		{
			alt: "Frente de la estancia de Domingo Ordoñana",
			credit: {
				title: "Frente de la Estancia de Domingo Ordoñana (1).JPG",
				artist: "Juan Manuel Banchero",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Frente_de_la_Estancia_de_Domingo_Ordo%C3%B1ana_(1).JPG",
			},
		},
	],
	llamadas: [
		{
			alt: "Mama vieja y gramillero bailando en las Llamadas",
			credit: {
				title: "Primera Jornada Desfile de Llamadas Sala de Medios IM 29.jpg",
				artist: "Sala de Medios - Intendencia de Montevideo",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Primera_Jornada_Desfile_de_Llamadas_Sala_de_Medios_IM_29.jpg",
			},
		},
		{
			alt: "Bailarina de candombe en el Desfile de Llamadas",
			credit: {
				title: "Primera Jornada Desfile de Llamadas Sala de Medios IM 01.jpg",
				artist: "Sala de Medios - Intendencia de Montevideo",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Primera_Jornada_Desfile_de_Llamadas_Sala_de_Medios_IM_01.jpg",
			},
		},
		{
			alt: "Saxofonista y tambores de candombe",
			credit: {
				title: "Primera Jornada Desfile de Llamadas Sala de Medios IM 17.jpg",
				artist: "Sala de Medios - Intendencia de Montevideo",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Primera_Jornada_Desfile_de_Llamadas_Sala_de_Medios_IM_17.jpg",
			},
		},
		{
			alt: "Vedettes de comparsa con trajes dorados",
			credit: {
				title: "Primera Jornada Desfile de Llamadas Sala de Medios IM 28.jpg",
				artist: "Sala de Medios - Intendencia de Montevideo",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Primera_Jornada_Desfile_de_Llamadas_Sala_de_Medios_IM_28.jpg",
			},
		},
		{
			alt: "Mama vieja frente a una casa de Barrio Sur",
			credit: {
				title: "Primera Jornada Desfile de Llamadas Sala de Medios IM 18.jpg",
				artist: "Sala de Medios - Intendencia de Montevideo",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Primera_Jornada_Desfile_de_Llamadas_Sala_de_Medios_IM_18.jpg",
			},
		},
	],
	piriapolis: [
		{
			alt: "Bahía de Piriápolis desde el cerro San Antonio",
			credit: {
				title: "Piriápolisgeneral.jpg",
				artist: "CITY MVD",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Piri%C3%A1polisgeneral.jpg",
			},
		},
		{
			alt: "Playa de Piriápolis en verano",
			credit: {
				title: "Piriapolis (46339261124).jpg",
				artist: "Marcelo Campi from Costa de Oro, Uruguay",
				license: "CC BY-SA 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
				page: "https://commons.wikimedia.org/wiki/File:Piriapolis_(46339261124).jpg",
			},
		},
		{
			alt: "Piriápolis desde el aire",
			credit: {
				title: "Photo DRONE 2022 11 13 131830 0334.jpg",
				artist: "CaptainDarwin",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Photo_DRONE_2022_11_13_131830_0334.jpg",
			},
		},
		{
			alt: "Bahía de Piriápolis y las sierras",
			credit: {
				title: "Piriápolisvista.JPG",
				artist: "Roxyuru",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Piri%C3%A1polisvista.JPG",
			},
		},
		{
			alt: "Rambla de Piriápolis en un día nublado",
			credit: {
				title: "Rambla piriapolis.jpg",
				artist: "Autor desconocido",
				license: "CC BY 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Rambla_piriapolis.jpg",
			},
		},
	],
	garzon: [
		{
			alt: "Puente circular sobre la laguna Garzón desde el aire",
			credit: {
				title: "Bridge Laguna Garzón-6.jpg",
				artist: "Jimmy Baikovicius from Montevideo, Uruguay",
				license: "CC BY-SA 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
				page: "https://commons.wikimedia.org/wiki/File:Bridge_Laguna_Garz%C3%B3n-6.jpg",
			},
		},
		{
			alt: "Puente de la laguna Garzón entre la laguna y el mar",
			credit: {
				title: "Bridge Laguna Garzón-5.jpg",
				artist: "Jimmy Baikovicius from Montevideo, Uruguay",
				license: "CC BY-SA 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
				page: "https://commons.wikimedia.org/wiki/File:Bridge_Laguna_Garz%C3%B3n-5.jpg",
			},
		},
		{
			alt: "Casas flotantes en la laguna Garzón",
			credit: {
				title: "Vista laguna Garzón by Victor Acosta.JPG",
				artist: "Victorh Acostam",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Vista_laguna_Garz%C3%B3n_by_Victor_Acosta.JPG",
			},
		},
		{
			alt: "Balsa de la laguna Garzón",
			credit: {
				title: "Balsa de Laguna Garzón by Victor Acosta.JPG",
				artist: "Victorh Acostam",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Balsa_de_Laguna_Garz%C3%B3n_by_Victor_Acosta.JPG",
			},
		},
		{
			alt: "Atardecer sobre la laguna Garzón",
			credit: {
				title: "Laguna Garzón Atardecer Mágico.JPG",
				artist: "Lanegra666",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Laguna_Garz%C3%B3n_Atardecer_M%C3%A1gico.JPG",
			},
		},
	],
	santateresa: [
		{
			alt: "Fortaleza de Santa Teresa",
			credit: {
				title:
					"Fortaleza de Santa Teresa, PN Santa Teresa, Rocha, Uruguay - panoramio.jpg",
				artist: "rodoluca",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Fortaleza_de_Santa_Teresa,_PN_Santa_Teresa,_Rocha,_Uruguay_-_panoramio.jpg",
			},
		},
		{
			alt: "Muralla de la fortaleza y el campo de Rocha",
			credit: {
				title: "Santa teresa Fort canon view (16132020642).jpg",
				artist: "Marcelo Campi from MVD, Uruguay",
				license: "CC BY-SA 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
				page: "https://commons.wikimedia.org/wiki/File:Santa_teresa_Fort_canon_view_(16132020642).jpg",
			},
		},
		{
			alt: "Playa Achiras desde un mirador",
			credit: {
				title: "Vista de la Playa Achiras en Santa Teresa (Rocha, Uruguay).JPG",
				artist: "Valequifis",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Vista_de_la_Playa_Achiras_en_Santa_Teresa_(Rocha,_Uruguay).JPG",
			},
		},
		{
			alt: "Pasarela de madera en la pajarera del parque",
			credit: {
				title: "Zona de los puentes en la Pajarera de Santa Teresa.JPG",
				artist: "Eca2107",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Zona_de_los_puentes_en_la_Pajarera_de_Santa_Teresa.JPG",
			},
		},
		{
			alt: "Sendero entre palmeras hacia el mar",
			credit: {
				title: "Rocha Department, Uruguay - panoramio.jpg",
				artist: "Gerardo Silveira",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Rocha_Department,_Uruguay_-_panoramio.jpg",
			},
		},
	],
	lunarejo: [
		{
			alt: "Casa de campo al pie de los cerros del Lunarejo",
			credit: {
				title: "Escuela en Valle del Lunarejo.JPG",
				artist: "Gfreitas2015",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Escuela_en_Valle_del_Lunarejo.JPG",
			},
		},
		{
			alt: "Pozo de agua entre paredes de piedra",
			credit: {
				title: "Valle del Lunarejo 35.JPG",
				artist: "Miriam Edith Leal",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Valle_del_Lunarejo_35.JPG",
			},
		},
		{
			alt: "Campo inundado y monte nativo en el valle",
			credit: {
				title:
					"Progne tapera (Golondrina Parda) en el Paisaje Protegido Valle del Lunarejo, Rivera, Uruguay.jpg",
				artist: "Cellosuite",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Progne_tapera_(Golondrina_Parda)_en_el_Paisaje_Protegido_Valle_del_Lunarejo,_Rivera,_Uruguay.jpg",
			},
		},
		{
			alt: "Cactus nativos sobre la roca",
			credit: {
				title:
					"Parodia mammulosa en el Paisaje Protegido Valle del Lunarejo, Rivera, Uruguay.jpg",
				artist: "Cellosuite",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Parodia_mammulosa_en_el_Paisaje_Protegido_Valle_del_Lunarejo,_Rivera,_Uruguay.jpg",
			},
		},
		{
			alt: "Flores silvestres del valle",
			credit: {
				title:
					"Vernonanthura montevidensis en el Paisaje Protegido Valle del Lunarejo, Rivera, Uruguay.jpg",
				artist: "Cellosuite",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Vernonanthura_montevidensis_en_el_Paisaje_Protegido_Valle_del_Lunarejo,_Rivera,_Uruguay.jpg",
			},
		},
	],
	minas: [
		{
			alt: "Cerro Arequita",
			credit: {
				title: "Arequita 01 (cropped).JPG",
				artist: "Gigoma",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Arequita_01_(cropped).JPG",
			},
		},
		{
			alt: "Cerro Arequita visto desde el aire",
			credit: {
				title: "Arequita (42565678595).jpg",
				artist: "Marcelo Campi from Costa de Oro, Uruguay",
				license: "CC BY-SA 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
				page: "https://commons.wikimedia.org/wiki/File:Arequita_(42565678595).jpg",
			},
		},
		{
			alt: "Paredón del cerro Arequita",
			credit: {
				title: "Cerro arequita.jpg",
				artist: "Bienflorencia",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Cerro_arequita.jpg",
			},
		},
		{
			alt: "Sierras de Lavalleja cerca de Minas",
			credit: {
				title: "Minas from a distance.JPG",
				artist: "Roxyuru",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Minas_from_a_distance.JPG",
			},
		},
		{
			alt: "Monumento a Artigas en el cerro, en Minas",
			credit: {
				title: "Cerro de Artigas, Minas, Lavalleja.JPG",
				artist: "Roxyuru",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Cerro_de_Artigas,_Minas,_Lavalleja.JPG",
			},
		},
	],
	costaeste: [
		{
			alt: "La Paloma y su costa desde el aire",
			credit: {
				title: "Vista aérea de La Paloma.JPG",
				artist: "Casaseneleste",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Vista_a%C3%A9rea_de_La_Paloma.JPG",
			},
		},
		{
			alt: "Faro de La Paloma al atardecer",
			credit: {
				title: "El Faro , La Paloma, Rocha - Uruguay (12869895133).jpg",
				artist: "Marcelo Campi from Uruguay.",
				license: "CC BY-SA 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
				page: "https://commons.wikimedia.org/wiki/File:El_Faro_,_La_Paloma,_Rocha_-_Uruguay_(12869895133).jpg",
			},
		},
		{
			alt: "Faro del Cabo de Santa María",
			credit: {
				title: "Faro de Cabo de Santa María, La Paloma, Rocha, Uruguay.jpg",
				artist: "Igna",
				license: "CC BY-SA 4.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
				page: "https://commons.wikimedia.org/wiki/File:Faro_de_Cabo_de_Santa_Mar%C3%ADa,_La_Paloma,_Rocha,_Uruguay.jpg",
			},
		},
		{
			alt: "Península de La Paloma con el faro",
			credit: {
				title: "La Paloma - 151227-6931-jikatu (24073598541).jpg",
				artist: "Jimmy Baikovicius from Montevideo, Uruguay",
				license: "CC BY-SA 2.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
				page: "https://commons.wikimedia.org/wiki/File:La_Paloma_-_151227-6931-jikatu_(24073598541).jpg",
			},
		},
		{
			alt: "Faro de La Paloma",
			credit: {
				title: "Faro La Paloma- foto original.JPG",
				artist: "Lau1105",
				license: "CC BY-SA 3.0",
				licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
				page: "https://commons.wikimedia.org/wiki/File:Faro_La_Paloma-_foto_original.JPG",
			},
		},
	],
};

export const PHOTOS: Record<string, StockPhoto[]> = Object.fromEntries(
	Object.entries(CREDITS).map(([id, list]) => [
		id,
		list.map((p, n) => ({
			src: `/photos/${id}/${n}.jpg`,
			thumb: `/photos/${id}/${n}-sm.jpg`,
			...p,
		})),
	]),
);

export const HERO = PHOTOS.hero[0];
